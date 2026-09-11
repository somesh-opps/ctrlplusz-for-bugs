# Ctrl+Z for Bugs

"Turn bugs into replayable evidence."

Ctrl+Z for Bugs is a developer debugging and bug-replay platform that captures the evidence surrounding a failure, packages it into a structured Bug Capsule, connects development and production failures, analyzes the evidence, allows replay/investigation, and verifies fixes. By bridging the gap between local development environments and live production applications, the platform enables teams to collaboratively track, understand, and permanently resolve failures without relying on manual reproduction steps.

### The Problem
*   **Contextless Errors**: Error messages alone lack the surrounding context (DOM state, network conditions, user actions) necessary to identify the root cause.
*   **Irreproducible Bugs**: Developers often cannot reproduce production bugs locally due to state differences.
*   **Disconnected Ecosystems**: Development errors (caught in the IDE/terminal) and production failures (caught in the browser) are disconnected and treated as isolated events.
*   **Manual Reconstruction**: Debugging requires painstakingly reconstructing the user's journey backward from the point of failure.
*   **Uncertain Verification**: Fixes are often verified manually or guessed, leading to regressions.

### Our Solution
**CAPTURE → UNDERSTAND → CORRELATE → REPLAY → VERIFY**

We solve these issues by intercepting errors at their exact moment of occurrence—whether in a user's browser or a developer's terminal—and packaging the complete state into an immutable "Bug Capsule." This capsule travels through our ecosystem, analyzed by AI and correlated against existing bugs, before landing in an interactive dashboard where it can be securely replayed and resolved.

---

## 2. CORE VALUE PROPOSITION

1.  **Evidence Instead of Just Errors**: Instead of a solitary stack trace, Ctrl+Z for Bugs gathers click trails, HTTP request durations, exact state variables, and viewport metrics.
2.  **Development + Production Correlation**: A unified schema links errors found during active coding in VS Code directly to corresponding production failures.
3.  **Replayable Bug Capsules**: Interactive dashboards reconstruct the precise sequence of events leading to a failure, allowing developers to visually replay the crash.
4.  **AI-Assisted Root-Cause Analysis**: (Powered by the VS Code extension) AI models ingest the Bug Capsule to generate immediate insights, blaming the correct commit, and proposing fixes.
5.  **Fix Verification**: The system tracks a bug's lifecycle from `detected` through to `verified`, actively correlating subsequent deployments against historical failure signatures.
6.  **Shared Contract Across All Components**: Every piece of the stack respects a single, universally shared TypeScript contract (`BugCapsule`), guaranteeing type safety across boundaries.
7.  **Sensitive-Data Sanitization**: Built-in recursive redaction automatically scrubs API keys, passwords, and tokens before telemetry leaves the host machine.
8.  **Failure-Safe SDK Instrumentation**: Production execution is rigorously isolated. The SDK is designed to gracefully absorb internal errors and `fetch` rejections without ever propagating crashes into the host application.

---

## 3. SYSTEM ARCHITECTURE

```mermaid
flowchart TD
    %% Production Flow
    subgraph Production Environment
        ProdApp[Production App] --> SDK[Bug Replay SDK]
        SDK --> ProdCapsule[Production Capsule]
    end

    %% Development Flow
    subgraph Development Environment
        IDE[VS Code] --> DevError[Development Error]
        DevError --> Extension[VS Code Extension]
        Extension --> DevCapsule[Development Capsule]
    end

    %% Backend & Dashboard Flow
    ProdCapsule --> Backend[Backend]
    DevCapsule --> Backend
    
    subgraph Ctrl+Z Platform
        Backend --> Correlation[Dev ↔ Prod Correlation]
        Correlation --> Dashboard[Dashboard]
        Dashboard --> Analysis[Analyze → Replay → Fix → Verify]
    end
```

---

## 4. MONOREPO STRUCTURE

Our platform is engineered as a monolithic repository (monorepo) using npm workspaces to share strict typing across independently deployed microservices.

```text
ctrlplusz-for-bugs/
├── sdk/
├── packages/
│   └── shared/
├── extension/
│   └── bug-replay/
├── backend/
├── apps/
│   └── dashboard/
├── frontend/
└── demo-app/
```

*   **`sdk/`**: (Owner: Member 1 / SDK Team) The browser-based JavaScript SDK that securely instruments production applications, capturing user activity and catching unhandled exceptions.
*   **`packages/shared/`**: The canonical TypeScript typing foundation. Provides the universal `BugCapsule` schemas and utilities guaranteeing cross-boundary compatibility.
*   **`extension/bug-replay/`**: (Owner: Member 2 / IDE Team) The VS Code extension that monitors local development terminals, parses compilation/runtime errors, and bridges local code context with live production evidence.
*   **`backend/`**: (Owner: Member 3 / Platform Team) The Python/FastAPI backend responsible for ingesting, validating, storing, and correlating Bug Capsules. 
*   **`apps/dashboard/`**: (Owner: Member 4 / UI Team) A Next.js interactive web dashboard for viewing correlated bugs, replaying sessions, and managing the AI-driven resolution lifecycle.
*   **`frontend/`**: Legacy/Alternative Vanilla JS web interface for basic capsule visualization.
*   **`demo-app/`**: A self-contained sandbox application utilized for End-to-End integration testing and hackathon demonstrations.

---

## 5. SDK

### SDK Purpose
The SDK (`@ctrlplus/bug-replay-sdk`) runs entirely inside the client's production web application. It acts as a silent observer—instrumenting the DOM, overriding history routers, hooking into `window.fetch`, and trapping unhandled exceptions. At the moment of a fatal application crash, the SDK freezes the current state, scrubs sensitive variables, constructs a `BugCapsule`, and transmits the payload over the network. 

### SDK API
The SDK exposes an incredibly straightforward initialization footprint designed to be dropped into the root of any web framework (React, Vue, Vanilla JS).

```ts
import { BugReplay } from "@ctrlplus/bug-replay-sdk";

// 1. Initialize the SDK
const bugReplay = new BugReplay({
  endpoint: "http://localhost:3000/api",
  apiKey: "your-production-api-key",
  appVersion: "1.0.0",
  debug: false // Enables verbose console logging when true
});
bugReplay.init();

// 2. Register application state 
// This function evaluates dynamically when a crash occurs.
bugReplay.captureState(() => ({
  cartItems: store.getCartCount(),
  userPreferences: store.getPreferences(),
  currentPage: window.location.pathname
}));

// 3. Manually track custom milestones (Optional)
bugReplay.track("checkout_initiated", { total: 100.50 });
```

### Verified Subsystems
The SDK currently natively implements and tests the following capture vectors:
*   **Navigation Tracking**: Safely overrides `history.pushState` and `history.replaceState`.
*   **Interaction Tracking**: Intercepts DOM clicks globally, extracting element selectors and truncated text contents.
*   **Network Tracking**: Proxies `window.fetch` strictly tracking request duration and HTTP response codes (omitting bodies to preserve privacy).
*   **Error Monitoring**: Broadly attaches to `window.error` and `unhandledrejection` events, coercing distinct primitive types into a normalized `BugError`.
*   **Sanitization**: Protects user privacy through deep recursive object cloning, replacing keys like `password` and `token` with `[REDACTED]`.
*   **Environment Profiling**: Snapshots viewport dimensions, locale settings, and navigator parameters.

*(Note: Features like automated visual DOM snapshotting (e.g., RRWeb) and XMLHttpRequest monitoring are currently Planned/Future Work.)*
