# Customer Demo — Local Integration Test

This directory is a **fresh project** that installs `@ctrlz/bug-sdk` from the locally-packed tarball and runs an end-to-end integration test.

## Purpose

This proves the full pipeline:

```
Customer Application
        ↓
@ctrlz/bug-sdk (installed from tarball)
        ↓
BugCapsule (canonical schema)
        ↓
HTTP POST /api/capsules (mock backend)
```

## Usage

```bash
# From repo root:
cd sdk && npm run build && npm pack
cp sdk/ctrlz-bug-sdk-*.tgz customer-demo/
cd customer-demo
npm install ./ctrlz-bug-sdk-0.1.0.tgz
node test.mjs
```

## Environment Variables

For testing against the real backend, create a `.env` file (never commit it):

```
CTRLZ_API_KEY=ctrlz_your_project_key_here
CTRLZ_API_URL=http://localhost:8000/api
```

> The integration test uses its own mock HTTP server and does NOT require a real API key.
