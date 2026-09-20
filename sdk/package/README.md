# @ctrlz/bug-sdk

**Ctrl+Z for Bugs** — Production SDK for automatic error capture, session replay, and Bug Capsule delivery.

[![npm version](https://img.shields.io/npm/v/@ctrlz/bug-sdk)](https://www.npmjs.com/package/@ctrlz/bug-sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## What Is Ctrl+Z for Bugs?

Ctrl+Z for Bugs is a debugging infrastructure platform that captures the **full context** of a production failure — user interactions, network calls, application state, and the error itself — and packages it into a structured **Bug Capsule**. Engineers can then replay the exact failure sequence without needing to reproduce it manually.

The platform has three components:

| Component | Description |
|---|---|
| **Production SDK** (`@ctrlz/bug-sdk`) | Captures runtime errors and context inside your customer-facing app |
| **VS Code Extension** | Captures development-time debugging information |
| **Ctrl+Z Backend** | Receives Bug Capsules, stores them, and provides AI-assisted analysis |

> The SDK and Bug Capsule format are **model-agnostic**. AI is an optional analysis layer, not a core dependency.

---

## What Does This SDK Do?

When installed in your production application, `@ctrlz/bug-sdk`:

1. **Monitors unhandled errors** (`window.error`, `unhandledrejection`) automatically.
2. **Records a pre-error event timeline** — clicks, navigations (including SPA route changes), and custom events — in a circular in-memory buffer.
3. **Captures network activity** — HTTP method, URL, status code, and duration via a non-invasive `fetch` interceptor.
4. **Captures application state** via a user-supplied state provider function (sanitized before transmission).
5. **Assembles a Bug Capsule** conforming to the canonical `BugCapsule` schema from `@ctrlplus/shared`.
6. **Sends the Bug Capsule** to the Ctrl+Z backend API via `POST /api/capsules`.

The SDK is designed to be **zero-crash**: any internal SDK error is swallowed silently to avoid interfering with your application.

---

## Installation

```bash
npm install @ctrlz/bug-sdk
```

---

## Quick Start

```typescript
import { BugReplay } from '@ctrlz/bug-sdk';

const ctrlz = new BugReplay({
  endpoint: 'https://your-ctrlz-backend.example.com/api',
  apiKey: process.env.CTRLZ_API_KEY!,
  appVersion: process.env.npm_package_version ?? '0.0.0',
});

// Call once, near the entry point of your application.
ctrlz.init();
```

That's it. The SDK will now automatically capture errors and send Bug Capsules to your backend.

---

## API Reference

### `new BugReplay(config)`

Creates a new SDK instance.

```typescript
const sdk = new BugReplay({
  endpoint: 'https://api.example.com/api', // Required
  apiKey: 'ctrlz_...',                     // Required — your project API key
  appVersion: '1.2.3',                     // Required — identifies your release
  debug: false,                            // Optional — verbose console logging
  maxEvents: 100,                          // Optional — event buffer size (default: 100)
});
```

### `sdk.init()`

Instruments the browser environment. Safe to call multiple times — only instruments once.

```typescript
sdk.init();
```

What `init()` activates:
- `window.error` listener (unhandled JS errors)
- `window.unhandledrejection` listener (unhandled Promise rejections)
- `document` click capture (captures element tag, id, class, visible text)
- `history.pushState` / `replaceState` wrapping (SPA route tracking)
- `window.fetch` interception (HTTP method, URL, status, duration)

### `sdk.track(type, data?)`

Record a custom event in the pre-error timeline.

```typescript
sdk.track('add_to_cart', { productId: 'abc123', price: 29.99 });
sdk.track('checkout_started');
```

### `sdk.capture(type, data?)`

Alias for `track()`.

### `sdk.captureState(provider)`

Register a function that returns current application state at the time of an error. The state is **automatically sanitized** — sensitive keys (`password`, `token`, `secret`, `apiKey`, `authorization`, `cookie`, `credential`, `ssn`, `cvv`, `cardNumber`) are replaced with `[REDACTED]`.

```typescript
sdk.captureState(() => ({
  cartItems: store.cart.items,
  userId: store.auth.userId,
  currentPage: router.currentRoute.path,
}));
```

> **Privacy note:** The sanitizer redacts known sensitive keys recursively. Always review what state you expose. Prefer shallow, UI-focused state over raw store dumps.

### `sdk.flush(error?)`

Manually build and send a Bug Capsule. Useful for caught errors you want to report explicitly.

```typescript
try {
  await riskyOperation();
} catch (err) {
  await sdk.flush(err instanceof Error ? err : new Error(String(err)));
}
```

Called without an argument, it sends a capsule with a `ManualFlush` error — useful for testing your integration.

### `sdk.getSessionId()`

Returns the current session ID string. The session ID is consistent across all events and the capsule.

```typescript
const sessionId = sdk.getSessionId();
```

---

## Configuration Reference

| Option | Type | Required | Default | Description |
|---|---|---|---|---|
| `endpoint` | `string` | ✅ | — | Base URL of your Ctrl+Z backend API |
| `apiKey` | `string` | ✅ | — | Your project-level API key |
| `appVersion` | `string` | ✅ | — | Your application version string |
| `debug` | `boolean` | ❌ | `false` | Enables `[BugReplay]` console logging |
| `maxEvents` | `number` | ❌ | `100` | Circular event buffer size |

---

## Environment Variables

We recommend providing configuration via environment variables, not hardcoded strings:

```bash
# .env (never commit this file)
CTRLZ_API_KEY=ctrlz_your_project_key_here
CTRLZ_API_URL=https://your-ctrlz-backend.example.com/api
```

```typescript
const sdk = new BugReplay({
  endpoint: process.env.CTRLZ_API_URL!,
  apiKey: process.env.CTRLZ_API_KEY!,
  appVersion: process.env.npm_package_version ?? '0.0.0',
});
```

> **Security:** Never commit `.env` files. Add `.env` and `.env.*` to your `.gitignore`. Never embed your API key in client-side bundle source (use a server-side proxy if needed).

---

## API Key Model

API keys identify your **Ctrl+Z project**. Obtain one from the Ctrl+Z dashboard by creating an Application.

Example key format: `ctrlz_abc123...`

The SDK sends your API key on every request using the `x-api-key` header:

```
POST /api/capsules HTTP/1.1
x-api-key: ctrlz_abc123...
Content-Type: application/json
```

**Keep your API key secret.** It is scoped to your project and workspace. If compromised, rotate it from the Ctrl+Z dashboard.

---

## Bug Capsule Schema

Every captured failure produces a `BugCapsule` conforming to the schema defined in `@ctrlplus/shared`:

```typescript
interface BugCapsule {
  id: string;              // Unique capsule ID
  source: 'production';   // Always 'production' for SDK captures
  createdAt: number;       // Unix timestamp (ms)
  sessionId: string;       // Browser session ID
  error: BugError;         // Normalized error (name, message, stack)
  events: BugEvent[];      // Pre-error event timeline
  state: Record<string, unknown> | null; // Sanitized app state
  network: NetworkEntry[] | null;        // HTTP activity
  environment: EnvironmentInfo;          // Browser/platform metadata
  status: 'detected';     // Initial status
}
```

The `BugCapsule` schema is the **single shared contract** between the SDK, the VS Code Extension, and the Ctrl+Z backend. It lives in `packages/shared` and is not duplicated inside the SDK.

---

## Backend Communication

The SDK sends Bug Capsules to:

```
POST {endpoint}/capsules
```

**Example request:**
```
POST https://api.example.com/api/capsules
x-api-key: ctrlz_abc123...
Content-Type: application/json

{ "id": "...", "source": "production", ... }
```

**Response:**
- `201 Created` — capsule accepted
- `401 Unauthorized` — invalid or missing API key
- `409 Conflict` — duplicate capsule ID
- `503 Service Unavailable` — backend temporarily unavailable

**Network failures are silently swallowed.** The SDK will never throw or crash your application if the backend is unreachable.

---

## Development vs Production

### Development / Local Testing

Point the SDK at your local backend:

```typescript
const sdk = new BugReplay({
  endpoint: 'http://localhost:8000/api',
  apiKey: 'ctrlz_dev_key',
  appVersion: '0.0.0-dev',
  debug: true, // Enable verbose logging in development
});
```

### Production

```typescript
const sdk = new BugReplay({
  endpoint: process.env.CTRLZ_API_URL!,
  apiKey: process.env.CTRLZ_API_KEY!,
  appVersion: process.env.npm_package_version!,
  debug: false,
});
```

---

## Full Integration Example

```typescript
// src/monitoring.ts
import { BugReplay } from '@ctrlz/bug-sdk';

export const ctrlz = new BugReplay({
  endpoint: process.env.CTRLZ_API_URL!,
  apiKey: process.env.CTRLZ_API_KEY!,
  appVersion: process.env.npm_package_version ?? '0.0.0',
  debug: process.env.NODE_ENV !== 'production',
});

// ── Register state provider (call before init) ──
ctrlz.captureState(() => ({
  cartItems: window.__STORE__?.cart?.items ?? [],
  userId: window.__STORE__?.auth?.userId ?? null,
  route: window.location.pathname,
}));

// ── Start instrumentation ──
ctrlz.init();

// ── Track custom business events ──
document.querySelector('#checkout-btn')?.addEventListener('click', () => {
  ctrlz.track('checkout_clicked', { cartSize: cart.length });
});

// ── Manually report a caught error ──
async function submitOrder(order: Order) {
  try {
    await api.post('/orders', order);
  } catch (err) {
    await ctrlz.flush(err instanceof Error ? err : new Error('Order submission failed'));
    throw err; // Re-throw so your UI can handle it
  }
}
```

---

## TypeScript Support

The package ships with full TypeScript declarations. All types are exported from the package root:

```typescript
import type {
  BugReplayConfig,
  StateProvider,
  BugCapsule,
  BugEvent,
  BugError,
  BugSource,
  BugStatus,
  NetworkEntry,
  EnvironmentInfo,
} from '@ctrlz/bug-sdk';
```

---

## Privacy and Security

- **Sensitive keys are redacted automatically.** The sanitizer replaces values at sensitive keys (`password`, `token`, `secret`, `apiKey`, `authorization`, `cookie`, `credential`, `ssn`, `cvv`, `cardNumber`) with `[REDACTED]` recursively across events, state, and network entries.
- **Form input values are never captured.** `<input>`, `<textarea>`, and `<select>` element text content is excluded from click events.
- **No AI/LLM provider credentials** are bundled in this package. AI analysis is an optional, server-side operation performed by the Ctrl+Z backend using its own credentials.
- **No database access.** This is a pure HTTP client. It only calls your configured `endpoint`.

---

## Versioning

This package follows [Semantic Versioning](https://semver.org/).

- **Patch** (`0.1.x`): Bug fixes, internal improvements
- **Minor** (`0.x.0`): New features, backward-compatible API additions
- **Major** (`x.0.0`): Breaking changes to the public API

The `BugCapsule` schema follows the shared contract in `@ctrlplus/shared`. Breaking schema changes will be accompanied by a major version bump.

---

## License

[MIT](LICENSE) © Ctrl+Z for Bugs
