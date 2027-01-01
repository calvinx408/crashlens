// Desktop shell for CrashLens. Runs the existing backend (server/index.js) inside
// Electron, serves the built React UI from build/, and forwards /api to the backend.
const { app, BrowserWindow, Menu, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const net = require('net');
const metrics = require('../server/metrics');

const API_PORT = Number(process.env.PORT) || 4000;
const BUILD_DIR = path.join(__dirname, '..', 'build');
let uiPort = 0; // set to a free port when the UI server starts

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

// Returns true if something already accepts connections on the backend port
// (for example, another copy of CrashLens is already running).
function backendInUse() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port: API_PORT });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

// Starts the backend. Requiring server/index.js starts its HTTP server on 127.0.0.1.
async function startBackend() {
  if (await backendInUse()) return;
  require('../server/index.js');
}

// Serves build/ and proxies /api/* to the backend, so the UI's relative /api calls work
// the same way they do under the React dev server.
function startUiServer() {
  const server = http.createServer((req, res) => {
    if (req.url === '/api' || req.url.startsWith('/api/') || req.url.startsWith('/api?')) {
      const proxy = http.request(
        {
          host: '127.0.0.1',
          port: API_PORT,
          path: req.url,
          method: req.method,
          headers: req.headers,
        },
        (upstream) => {
          res.writeHead(upstream.statusCode || 502, upstream.headers);
          upstream.pipe(res);
        }
      );
      proxy.on('error', () => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Backend is not reachable' }));
      });
      req.pipe(proxy);
      return;
    }

    let urlPath;
    try {
      urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }
    let filePath = path.join(BUILD_DIR, urlPath);
    // Stay inside build/.
    if (!filePath.startsWith(BUILD_DIR)) {
      res.writeHead(403).end();
      return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(BUILD_DIR, 'index.html'); // single-page app fallback
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  // Port 0 asks the OS for any free port, so another app on a fixed port cannot block startup.
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      uiPort = server.address().port;
      resolve(server);
    });
  });
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 900,
    minHeight: 600,
    title: 'CrashLens',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    autoHideMenuBar: true,
    backgroundColor: '#ffffff',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Links to other sites open in the user's normal browser, not inside the app.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.loadURL(`http://127.0.0.1:${uiPort}/`);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Only one copy of the app at a time. A second launch just focuses the first window.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    try {
      await startBackend();
      await startUiServer();
    } catch (err) {
      dialog.showErrorBox('CrashLens could not start', `${err.message}`);
      app.quit();
      return;
    }
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('before-quit', () => {
    metrics.stopSampler();
  });
}
