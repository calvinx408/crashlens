# CrashLens

[![Release](https://github.com/calvinx408/crashlens/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/calvinx408/crashlens/actions/workflows/release.yml)

A local, readable dashboard for figuring out why your Windows PC crashed, froze, or got slow.
It reads your real Windows event logs and live performance counters, explains them in plain
language, and can ask a local AI model (through [Ollama](https://ollama.com)) to walk you through
the likely cause. Everything runs on your computer.

## Screenshots

**Events:** real System log entries in plain language, with severity badges and a detail panel.

![Events tab](docs/screenshots/events.png)

**Performance:** CPU, memory, network, and disk over the last 10 minutes, with top processes and
an Ollama analysis of the slowdown.

![Performance tab](docs/screenshots/performance.png)

## Why it's cool

- **Plain English instead of Event Viewer walls of text.** Common event IDs get a title and a
  short explanation, such as "Unexpected shutdown (power loss or crash)" for event 41.
- **Crash spotting.** Events that look crash-related (bugchecks, unexpected shutdowns, app crashes,
  critical errors) get flagged, so you can start where it matters.
- **Performance graphs next to the events.** CPU, memory, network, and disk over the last 10 minutes,
  plus the processes using the most CPU right now. A spike in the graph at the same time as a crash
  event is often the clue you need.
- **One-click AI help.** "Explain with Ollama" describes a single event, and "Troubleshoot slowness"
  looks at the last 5 minutes of numbers and suspects a bottleneck.
- **Private by design.** No cloud service, no account, no telemetry. The AI model runs on your PC.

## Requirements

- Windows 10 or 11
- [Ollama](https://ollama.com) running locally, with at least one model pulled, for example:
  ```
  ollama pull qwen3-coder:30b
  ```
  A smaller model such as `qwen2.5vl:7b` also works. Use `OLLAMA_MODEL` to pick one (see below).
- [Node.js](https://nodejs.org) (LTS version), only if you want to run from source or build the exe.
  The downloaded `CrashLens.exe` doesn't need it.

## Quick start

1. Download `CrashLens.exe` from the [latest release](https://github.com/calvinx408/crashlens/releases/latest).
2. Double-click it. No install needed.

The app opens in its own window and starts its own backend, so there are no terminal windows
or browser tabs to manage.

The exe is not code-signed, so Windows SmartScreen may show a warning the first time. Choose
**More info** → **Run anyway**.

## Run from source

```
npm install
npm run desktop
```

`npm run desktop` opens the same app from the source code. To build `dist\CrashLens.exe` yourself,
run `npm run dist`.

## Configuration

Set these environment variables before starting, if you need to change the defaults:

| Variable | Default | Purpose |
| --- | --- | --- |
| `OLLAMA_MODEL` | `qwen3-coder:30b` | Model used for the explanations |
| `OLLAMA_URL` | `http://localhost:11434` | Where Ollama is listening |
| `PORT` | `4000` | Port for the backend API |

## How it works

```
CrashLens window (Electron)
   │  loads the UI from a local server on a free port
   │  /api/* requests are forwarded to the backend
   ▼
Backend (Node.js, port 4000, 127.0.0.1 only)
   ├─ Event logs      ── PowerShell Get-WinEvent
   ├─ Performance     ── one PowerShell process reading Windows counters every 2 s
   └─ AI analysis     ── HTTP to your local Ollama
```

- The backend uses only built-in Node.js modules, so there are no extra server packages.
- It listens on `127.0.0.1` only, so other computers on your network can't reach it.

## Privacy

- Event log data and performance numbers stay on your computer.
- When you click an AI button, the event or performance summary goes to **your local Ollama**
  only. Nothing is sent to a cloud service.
- The project contains no personal data, keys, or machine-specific settings.

## Troubleshooting

- **Events show "Showing demo data".** The backend isn't reachable. Close CrashLens completely,
  then open it again.
- **Security log fails.** Reading the Security log usually requires an administrator. Right-click
  `CrashLens.exe` and choose **Run as administrator**.
- **"Could not reach Ollama".** Start Ollama and make sure the model in `OLLAMA_MODEL` is pulled.
- **CrashLens won't start, or says port 4000 is in use.** Another program, or another copy of
  CrashLens, is using the backend port. Close it, or set `PORT` to a different number.
- **Performance tab says data isn't available.** Wait about 10 seconds after the app starts.
  The sampler needs a few samples before the charts fill in.

## Development

```
npm run desktop  # run the Electron desktop app from source
npm run build    # production build of the UI into build/
npm run dist     # build dist/CrashLens.exe (runs the production build first)
```

Project layout:

```
electron/main.js       desktop app: starts the backend, serves build/, opens the window
server/index.js        API routes, event logs, Ollama calls
server/metrics.js      background performance sampler
src/App.tsx            layout, tabs, data loading
src/components/        event list, event detail, filters, performance charts
src/knownEvents.ts     plain-language titles for common event IDs and crash detection
.github/workflows/     CI: builds CrashLens.exe and publishes a release on every merge to main
docs/releasing.md      how releases work
```

## Releases

Every push to `main` (including a merged pull request) runs the **Release** workflow. It builds
`CrashLens.exe` on Windows and publishes it as a GitHub Release tagged `v<version>-build.<run number>`,
with release notes generated from the commits since the last release. Details are in
[docs/releasing.md](docs/releasing.md).

## Contributing

Add more event IDs to `src/knownEvents.ts`. Each entry needs a title, a plain-language explanation,
and an optional `crashRelated` flag.

## License

CrashLens is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE).
You may use, modify, and share it for noncommercial purposes. Selling it, or using it in a
commercial product or service, is not permitted without a separate commercial license from the author.

Contributions are welcome. By submitting a contribution, you agree that it may be distributed
under this license.
