# Releasing CrashLens

CrashLens ships as a single Windows executable, `CrashLens.exe`, attached to a GitHub Release.
A release is made automatically. There is nothing to run by hand.

## What happens on a merge

1. A commit lands on `main`, either by a direct push or by merging a pull request.
2. The **Release** workflow (`.github/workflows/release.yml`) starts on a Windows runner.
3. It installs dependencies with `npm ci`, then runs `npm run dist`. That builds the React UI
   and packages it with Electron into `dist/CrashLens.exe`.
4. It creates a GitHub Release with that exe attached.

Release tag: `v<version>-build.<run number>`, for example `v1.0.0-build.12`.
- `<version>` comes from `version` in `package.json`.
- `<run number>` is a counter GitHub increments on every workflow run, so tags never repeat.

Release title: `CrashLens <version> (build <run number>)`. The release is marked **Latest**.
Release notes are generated from the commits and pull requests since the previous release.

The workflow runs only on `main`. Pull requests don't build a release, so a broken branch
won't publish anything.

## Bumping the version

The version in the tag comes from `package.json`. Bump it when a release is a meaningful
new version, for example 1.0.0 → 1.1.0:

```
npm version minor --no-git-tag-version
```

Commit the change with the feature or fix. Build-only changes can keep the same version.

## Checking a release

- Go to **Actions** → **Release** and confirm the latest run is green.
- Go to **Releases** and download `CrashLens.exe`. Run it to confirm it starts.

## Running a release manually

Use **Actions** → **Release** → **Run workflow**. This builds from the current `main` and
publishes a new release. It's useful if you need to rebuild without a code change.

## Troubleshooting

- **Build fails on `npm ci`**: `package-lock.json` is out of sync with `package.json`. Run
  `npm install` locally, commit the updated lock file, and push.
- **Build fails on the UI step with warnings**: the workflow sets `CI=false` so Create React App
  doesn't treat lint warnings as errors. If you see a failure here, read the build log for the
  real error.
- **Release step fails with a permissions error**: the workflow needs `contents: write`. Check
  that repository settings under **Actions → General → Workflow permissions** allow read and
  write for `GITHUB_TOKEN`.
- **Release already exists for a tag**: this shouldn't happen, because the build number changes
  each run. If it does, delete the conflicting release and tag, then re-run the workflow.

## Code signing

The exe is not signed. Windows SmartScreen will warn on first run. To sign it later, add a
certificate as a repository secret and set `CSC_LINK` and `CSC_KEY_PASSWORD` in the workflow,
then remove `CSC_IDENTITY_AUTO_DISCOVERY: 'false'`.
