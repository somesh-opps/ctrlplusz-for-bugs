# 📘 Ctrl+Z for Bugs — Official Developer Integration Guide

> **"If you can't reproduce it, replay it."**  
> Complete developer guide and architecture reference for integrating, running, and extending **Ctrl+Z for Bugs**.

---

## 📑 Table of Contents

1. [Part 1 — Project Overview](#part-1--project-overview)
2. [Part 2 — Complete Architecture](#part-2--complete-architecture)
3. [Part 3 — Browser SDK Integration Guide](#part-3--browser-sdk-integration-guide)
4. [Part 4 — Applications & Workspace Isolation](#part-4--applications--workspace-isolation)
5. [Part 5 — VS Code Extension Installation & Workflow](#part-5--vs-code-extension-installation--workflow)
6. [Part 6 — Developer Workflow End-to-End](#part-6--developer-workflow-end-to-end)
7. [Part 7 — The Bug Capsule Data Contract](#part-7--the-bug-capsule-data-contract)
8. [Part 8 — Replay Implementation Explained](#part-8--replay-implementation-explained)
9. [Part 9 — AI Services & Credits System](#part-9--ai-services--credits-system)
10. [Part 10 — Algorand Micropayments (TestNet Only)](#part-10--algorand-micropayments-testnet-only)
11. [Part 11 — Security & Data Privacy](#part-11--security--data-privacy)
12. [Part 12 — ByteCart Reference Implementation](#part-12--bytecart-reference-implementation)
13. [Part 13 — Local Development Setup](#part-13--local-development-setup)
14. [Part 14 — Configuration Reference](#part-14--configuration-reference)
15. [Part 15 — Troubleshooting Guide](#part-15--troubleshooting-guide)
16. [Part 16 — Future Extensibility](#part-16--future-extensibility)

---

## Part 1 — Project Overview

### What is Ctrl+Z for Bugs?

**Ctrl+Z for Bugs** is a developer-centric failure intelligence and evidence replay platform. It addresses the fundamental disconnect in modern software engineering:

> **"A critical bug was triggered by a user in production, but the engineering team cannot reproduce it locally."**

Standard application monitoring tools (APMs, error trackers) tell developers *that* an exception occurred and attach a stack trace. However, stack traces alone rarely explain *why* the system entered an invalid state or *what exact sequence of actions* led to the crash.

Ctrl+Z for Bugs captures the complete runtime context surrounding a failure into a structured evidence package and portable debugging artifact called a **Bug Capsule**.

### The Bug Capsule Concept

A **Bug Capsule** is a structured evidence package and portable debugging artifact uniting all causal data collected during a failure event:
- **Error Metadata**: Exception name, message, stack trace, and exact file/line/column coordinates.
- **Event Stream**: Precursor DOM clicks, text inputs, route navigations, console logs, and custom breadcrumbs.
- **Application State**: Dynamic client state snapshot captured at the moment of failure.
- **Network Activity**: Fetch/XHR HTTP requests, response status codes, durations, and payloads.
- **Runtime Environment**: Browser version, operating system, viewport size, language, and system architecture.
- **Development Context**: Local terminal output, source code snippets, active Git branch, commit hash, and working tree diff hunks.
- **AI Analysis**: Root cause identification, plain-English explanation, confidence score, and proposed code diffs.

> [!NOTE]
> Bug capsules are dynamic entities stored in the backend REST service. Their lifecycle status advances through explicit stages (`detected` → `investigating` → `fix_proposed` → `fixed` → `verified` / `archived`), and their metadata can be updated or pruned via `PATCH /api/capsules/{id}` and `DELETE /api/capsules/{id}`.

### The 5-Stage Lifecycle

```mermaid
flowchart LR
    A["1. CAPTURE"] --> B["2. CORRELATE"]
    B --> C["3. UNDERSTAND"]
    C --> D["4. REPLAY"]
    D --> E["5. FIX"]
```

1. **CAPTURE**: Telemetry is gathered from the running frontend via the Browser SDK (`@ctrlplus/bug-replay-sdk`) or from the local development environment via the VS Code Extension (`ctrlz-for-bugs`).
2. **CORRELATE**: The platform compares production crashes with development failures, using error signatures, stack traces, and code coordinates to bridge production anomalies with local codebases.
3. **UNDERSTAND**: An AI analyzer investigates the combined evidence (error, timeline, source snippet, git diff) to derive the root cause and generate a fix proposal.
4. **REPLAY**: Developers step through an interactive, chronological reproduction timeline representing user actions, network calls, and state transitions leading up to the crash point.
5. **FIX & VERIFY**: Developers apply the recommended code change directly in their editor and run local verification to advance the capsule status to `verified`.

### Production vs. Development Responsibilities

| Responsibility | Production Layer (Browser SDK) | Development Layer (VS Code Extension) |
|---|---|---|
| **Primary Goal** | Capture end-user telemetry during runtime failures | Capture compiler, build, and runtime terminal errors in IDE |
| **Data Produced** | DOM interactions, navigation, client state, network calls | Terminal stdout/stderr, stack traces, source files, Git diffs |
| **Privacy Handling** | Inputs and known sensitive tokens are redacted | Local source paths and development environment flags |
| **Ingestion Target** | `POST /api/capsules` with Application API Key | `POST /api/capsules` with Application API Key |

---

## Part 2 — Complete Architecture

The platform connects production client applications, local developer workstations, a central FastAPI ingestion backend, and a Next.js web dashboard.

```mermaid
flowchart TD
    subgraph ClientApplications["Client Applications (Production / Staging / Demo)"]
        BrowserApp["Web Application / ByteCart (:5173)"]
        BrowserSDK["@ctrlplus/bug-replay-sdk"]
        BrowserApp -->|instruments| BrowserSDK
    end

    subgraph DeveloperEnvironment["Developer Workstation (Local IDE)"]
        VSCode["VS Code IDE"]
        TerminalWatcher["Terminal Shell Watcher"]
        ExtAPI["CtrlPlusClient (Extension)"]
        VSCode --> TerminalWatcher
        TerminalWatcher --> ExtAPI
    end

    subgraph CoreBackend["Core Backend Service (:8000)"]
        FastAPI["FastAPI REST Server (:8000)"]
        AuthMiddleware["Supabase Auth & API Key Middleware"]
        CapsulesRouter["/api/capsules"]
        AppsRouter["/api/applications"]
        BillingRouter["/api/credits"]
        AIService["BugAnalyzer (Groq / OpenAI LLM)"]
        Sanitizer["Sanitization & Redaction Layer"]

        FastAPI --> AuthMiddleware
        AuthMiddleware --> CapsulesRouter
        AuthMiddleware --> AppsRouter
        AuthMiddleware --> BillingRouter
        CapsulesRouter --> Sanitizer
        CapsulesRouter --> AIService
    end

    subgraph DataStorage["Data Persistence"]
        MongoDB[("MongoDB Atlas")]
        CapsulesCol[("capsules")]
        AppsCol[("applications")]
        WalletsCol[("credit_wallets")]
        TxCol[("credit_transactions")]
        PaymentsCol[("payments")]

        MongoDB --> CapsulesCol
        MongoDB --> AppsCol
        MongoDB --> WalletsCol
        MongoDB --> TxCol
        MongoDB --> PaymentsCol
    end

    subgraph DashboardApp["Web Dashboard (:3000)"]
        NextDashboard["Next.js App Router (:3000)"]
        TimelineView["Replay & Timeline Player"]
        AIView["AI Root Cause & Code Diff"]
        PeraConnect["Pera Wallet / Algorand TestNet"]
    end

    BrowserSDK -->|"POST /api/capsules (X-API-Key)"| FastAPI
    ExtAPI -->|"POST /api/capsules (X-API-Key)"| FastAPI
    FastAPI --> MongoDB
    NextDashboard -->|"GET/POST /api/capsules (Bearer JWT)"| FastAPI
    NextDashboard -->|"Algorand TestNet Txn Verification"| BillingRouter
```

### Port Allocation

| Component | Default URL | Description |
|---|---|---|
| **Next.js Dashboard** | `http://localhost:3000` | Web management interface, timeline replay, AI insights, and billing |
| **FastAPI Backend** | `http://localhost:8000` | Ingestion engine, capsule persistence, AI analysis, Algorand verification |
| **ByteCart Frontend** | `http://localhost:5173` | E-commerce reference application instrumented with Browser SDK |
| **ByteCart Backend** | `http://localhost:8001` | Simulated FastAPI payment backend demonstrating deterministic failures |

---

## Part 3 — Browser SDK Integration Guide

The browser telemetry package is located in `sdk/` and named **`@ctrlplus/bug-replay-sdk`** (`v0.1.0`).

> [!IMPORTANT]
> **Package Distribution & Monorepo Status**:
> `@ctrlplus/bug-replay-sdk` is an **internal monorepo/workspace package** and is **not published to the public npm registry**.
> - **Within this monorepo** (e.g., in `demo/bytecart/` or `dashboard/`), declare it as a workspace dependency:
>   ```json
>   "dependencies": {
>     "@ctrlplus/bug-replay-sdk": "workspace:*"
>   }
>   ```
> - **For external applications**, build the package locally:
>   ```bash
>   pnpm --filter @ctrlplus/bug-replay-sdk build
>   ```
>   and install it via local file or directory reference:
>   ```bash
>   pnpm add /path/to/ctrlplusz-for-bugs/sdk
>   # or
>   npm install /path/to/ctrlplusz-for-bugs/sdk
>   ```
> *(Standard registry `npm install @ctrlplus/bug-replay-sdk` commands only apply if the package is published to an external npm registry in the future).*

### 1. Configuration Options

The SDK constructor accepts a `BugReplayConfig` object:

```typescript
export interface BugReplayConfig {
  /** Base API endpoint of the backend (e.g. "http://localhost:8000/api") */
  endpoint: string;
  /** Application API key generated in the dashboard, sent in the x-api-key header */
  apiKey: string;
  /** Semver or git commit hash of your application build */
  appVersion: string;
  /** Enable verbose console debugging (default: false) */
  debug?: boolean;
  /** Maximum number of events to retain in the ring buffer (default: 100) */
  maxEvents?: number;
}
```

### 2. Framework Integrations

#### A. Vanilla JavaScript / TypeScript

```typescript
import { BugReplay } from '@ctrlplus/bug-replay-sdk';

const bugReplay = new BugReplay({
  endpoint: 'http://localhost:8000/api',
  apiKey: 'brk_your_application_api_key_here',
  appVersion: '1.0.0',
  debug: false,
  maxEvents: 100,
});

// Activate DOM listener, error monitor, and network interceptor
bugReplay.init();
```

#### B. React 18 / 19 (Vite)

In your application entry point (e.g., `src/main.tsx`):

```tsx
import { createRoot } from 'react-dom/client';
import { BugReplay } from '@ctrlplus/bug-replay-sdk';
import App from './App';
import './index.css';

// Initialize SDK prior to mounting the React component tree
export const bugReplay = new BugReplay({
  endpoint: import.meta.env.VITE_CTRL_Z_API_URL || 'http://localhost:8000/api',
  apiKey: import.meta.env.VITE_CTRL_Z_API_KEY || 'brk_demo_api_key',
  appVersion: '1.0.0',
  debug: import.meta.env.DEV,
});

bugReplay.init();

createRoot(document.getElementById('root')!).render(<App />);
```

#### C. Next.js (App Router)

In Next.js, initialize the SDK inside a dedicated Client Component to avoid server-side execution:

```tsx
// components/bug-replay-provider.tsx
'use client';

import { useEffect } from 'react';
import { BugReplay } from '@ctrlplus/bug-replay-sdk';

export function BugReplayProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sdk = new BugReplay({
        endpoint: process.env.NEXT_PUBLIC_API_URL 
          ? `${process.env.NEXT_PUBLIC_API_URL}/api` 
          : 'http://localhost:8000/api',
        apiKey: process.env.NEXT_PUBLIC_CTRL_Z_API_KEY || '',
        appVersion: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
      });
      sdk.init();
    }
  }, []);

  return <>{children}</>;
}
```

Mount it in `app/layout.tsx`:

```tsx
import { BugReplayProvider } from '@/components/bug-replay-provider';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <BugReplayProvider>{children}</BugReplayProvider>
      </body>
    </html>
  );
}
```

### 3. Advanced SDK Features

#### Capturing Application State
Register a state provider callback. When an unhandled error occurs, the SDK invokes this callback to attach a state snapshot to the capsule:

```typescript
// Register Redux, Zustand, or custom state store
bugReplay.captureState(() => {
  return {
    cart: useCartStore.getState().items,
    user: {
      isAuthenticated: true,
      role: 'customer',
    },
    activeRoute: window.location.pathname,
  };
});
```

#### Custom Breadcrumbs and Event Tracking
Log business milestones or critical operations into the event ring buffer:

```typescript
// Track custom business telemetry
bugReplay.track('coupon_applied', {
  couponCode: 'SAVE20',
  discountAmount: 15.00,
});

// Alias for track()
bugReplay.capture('checkout_step_reached', {
  step: 'payment_review',
});
```

#### Manual Error Reporting (Catch Blocks)
Report caught exceptions that would not trigger `window.onerror`:

```typescript
try {
  await processPayment(paymentDetails);
} catch (error) {
  // Explicitly package and transmit the error as a Bug Capsule
  await bugReplay.flush(error instanceof Error ? error : new Error(String(error)));
  
  // Display fallback UI to customer
  showErrorNotification("Payment failed. Our team has received the replay evidence.");
}
```

---

## Part 4 — Applications & Workspace Isolation

To prevent telemetry collision and ensure enterprise data segregation, Ctrl+Z for Bugs implements a four-tier isolation hierarchy:

```text
User (Supabase Identity)
  └── Workspace (`workspaceId`)
        └── Application (`id`, `name`, `environment`, `apiKey`)
              └── Bug Capsules (`workspaceId`, `applicationId`)
```

### 1. Workspaces
Every user authenticated through Supabase is bound to a workspace (`workspace-<user_id>`). All database queries against capsules, applications, and credit ledgers strictly filter by `workspaceId`.

### 2. Creating an Application
Applications represent distinct systems or services (e.g., "ByteCart Web", "Admin Portal", "Payment Gateway").

To create an application:
1. Navigate to **Applications** in the Dashboard (`/applications`).
2. Click **Create Application**.
3. Specify:
   - **Name**: e.g., `ByteCart Storefront`
   - **URL**: e.g., `https://bytecart.example.com`
   - **Environment**: `development`, `staging`, or `production`
   - **Description**: Optional service notes

### 3. API Keys
Upon creation, the backend generates a secure API key:
- **Format**: `brk_<32 url-safe random characters>` (e.g., `brk_7f8a9b2c3d4e5f60718293a4b5c6d7e8...`)
- **Storage**: Stored in the `applications` collection in MongoDB.
- **Display**: Shown unmasked only once upon creation. In subsequent dashboard views, it is masked as:
  ```text
  brk_****************abcd
  ```

### 4. SDK Request Authentication
When the Browser SDK or VS Code Extension dispatches a Bug Capsule to `POST /api/capsules`, it must include the HTTP header:

```http
POST /api/capsules HTTP/1.1
Host: localhost:8000
Content-Type: application/json
X-API-Key: brk_your_api_key_here
```

The backend authentication middleware:
1. Validates the `X-API-Key` header against the `applications` collection.
2. Injects the verified `workspaceId` and `applicationId` directly into the capsule document.
3. Automatically transitions the application status to `connected`.

---

## Part 5 — VS Code Extension Installation & Workflow

The development companion extension is identified as **`ctrlplusz.ctrlz-for-bugs`**.

> [!NOTE]
> The extension is packaged and installed locally via a `.vsix` archive and is **not published to the public VS Code Marketplace**.

### 1. Build and Package the VSIX Locally

The extension is maintained directly inside the `extension/` directory of the monorepo:

```bash
# 1. Navigate to the extension directory
cd extension

# 2. Verify TypeScript types
pnpm run check-types

# 3. Compile the extension bundle via esbuild
node esbuild.js

# 4. Package into an installable VSIX file
pnpm run package:vsix
```

This compiles `extension/src` into `extension/dist/extension.js` and outputs `ctrlz-for-bugs-0.1.0.vsix`.

### 2. Install into VS Code

Install the local VSIX file into your VS Code editor:

```bash
code --install-extension ctrlz-for-bugs-0.1.0.vsix
```

Alternatively, open VS Code, go to the Extensions view (`Ctrl+Shift+X`), click the **`...`** (Views and More Actions) menu, and select **Install from VSIX...**.

### 3. Configuration Settings

In your VS Code `settings.json`:

```json
{
  "ctrlplusz.backendUrl": "http://localhost:8000",
  "ctrlplusz.apiKey": "brk_your_application_api_key"
}
```

- `ctrlplusz.backendUrl`: The URL of the FastAPI ingestion service (default: `http://localhost:8000`).
- `ctrlplusz.apiKey`: Application key for synchronizing local bug capsules with your workspace.

### 4. Registered Extension Commands

| Command Identifier | Command Palette Title | Description |
|---|---|---|
| `ctrlplusz.startMonitoring` | `Ctrl+Z for Bugs: Start Terminal Monitoring` | Attaches listener to all active integrated terminal shell executions |
| `ctrlplusz.stopMonitoring` | `Ctrl+Z for Bugs: Stop Terminal Monitoring` | Pauses terminal monitoring and detaches execution listeners |
| `ctrlplusz.showLastError` | `Ctrl+Z for Bugs: Show Last Bug Capsule` | Displays the most recently captured local bug capsule with action buttons |
| `ctrlplusz.analyzeLastBug` | `Ctrl+Z for Bugs: Analyze Last Bug Capsule with AI` | Dispatches the active capsule to the AI service for root-cause analysis |
| `ctrlplusz.syncLastBug` | `Ctrl+Z for Bugs: Sync Last Bug Capsule` | Explicitly synchronizes the local capsule with the FastAPI backend |
| `ctrlplusz.replayLastBug` | `Ctrl+Z for Bugs: Replay Last Bug` | Opens the interactive Webview timeline player inside VS Code |
| `ctrlplusz.findCorrelations` | `Ctrl+Z for Bugs: Find Correlated Bugs (Dev ↔ Prod)` | Queries backend for production capsules matching the local failure |
| `ctrlplusz.openBugPanel` | `Ctrl+Z for Bugs: Open Bug Replay Panel` | Opens the full-featured diagnostic inspection panel |

### 5. Terminal Error Detection Engine

The extension uses VS Code's `vscode.window.onDidStartTerminalShellExecution` and `vscode.window.onDidEndTerminalShellExecution` APIs:
1. **Real-Time Stream Interception**: Monitors terminal stdout/stderr for crash indicators (e.g., `Traceback (most recent call last):`, `Uncaught TypeError:`, `KeyError:`, `AssertionError`).
2. **Stack & Source Extraction**: Parses error names, messages, relative file paths, and line numbers. It extracts the surrounding source code lines directly from your local workspace file.
3. **Git Context Association**: Queries the active workspace repository to capture branch name, commit hash, dirty status, and working tree diff hunks.
4. **Instant Action Prompts**: When a crash occurs, a notification appears with options:
   - **`▶ Replay Bug`**: Opens the step-by-step event replay.
   - **`🤖 Analyze Bug`**: Triggers AI root-cause analysis.
   - **`Open Error Location`**: Jumps directly to the failing line in the editor.

---

## Part 6 — Developer Workflow End-to-End

Here is how a developer uses Ctrl+Z for Bugs to solve a hard-to-reproduce bug:

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant App as Browser App (ByteCart)
    participant SDK as Browser SDK
    participant Backend as FastAPI Backend (:8000)
    actor Developer
    participant IDE as VS Code Extension
    participant Dash as Dashboard (:3000)

    Customer->>App: Clicks "Buy", enters coupon, submits checkout
    App->>App: Uncaught KeyError / TypeError crashes payment
    SDK->>SDK: Aggregates events, state snapshot, and error
    SDK->>Backend: POST /api/capsules (X-API-Key)
    Backend-->>Backend: Sanitize, store in MongoDB, mark 'detected'

    Developer->>Dash: Opens Dashboard, views new capsule in /bugs
    Developer->>Dash: Reviews Failure Timeline, Network 500, and State Card

    Developer->>IDE: Runs local reproduction script in terminal
    IDE->>IDE: TerminalWatcher detects failure, extracts local source context
    IDE->>Backend: POST /api/capsules (source: development)

    Developer->>IDE: Runs "Ctrl+Z for Bugs: Find Correlated Bugs"
    Backend-->>IDE: Returns matched production capsule (Score: 95%)

    Developer->>Dash: Clicks "Analyze with AI"
    Backend->>Backend: Deducts 1 credit, executes LLM BugAnalyzer
    Backend-->>Dash: Returns rootCause, explanation, suggestedFix, and codeChange

    Developer->>IDE: Applies recommended fix in source code
    Developer->>Dash: Clicks "Verify Fix" -> Status updated to 'verified'
```

---

## Part 7 — The Bug Capsule Data Contract

The canonical data contract is defined in `@ctrlplus/shared` (`packages/shared/src/capsule.ts` and `events.ts`).

### TypeScript Schema

```typescript
export type BugSource = 'development' | 'production';

export type BugStatus =
  | 'detected'
  | 'investigating'
  | 'fix_proposed'
  | 'fixed'
  | 'verified';

export interface BugErrorLocation {
  file: string;
  line: number;
  column?: number;
  functionName?: string;
}

export interface BugError {
  name: string;
  message: string;
  stack?: string;
  locations?: BugErrorLocation[];
  raw?: string;
}

export interface NetworkEntry {
  method: string;
  url: string;
  status?: number | null;
  duration?: number;
  timestamp?: number;
  sessionId?: string;
  [key: string]: unknown;
}

export interface EnvironmentInfo {
  platform: string;
  userAgent?: string;
  appVersion?: string;
  url?: string;
  screenWidth?: number;
  screenHeight?: number;
  language?: string;
  [key: string]: unknown;
}

export interface BugEvent<T = Record<string, unknown>> {
  id: string;
  sessionId: string;
  timestamp: number;
  type:
    | 'click'
    | 'input'
    | 'navigation'
    | 'error'
    | 'custom'
    | 'state'
    | 'network'
    | 'init'
    | 'terminal_command'
    | 'terminal_output'
    | 'source_context'
    | 'git_state'
    | 'environment'
    | 'ai_analysis'
    | 'user_action'
    | 'console';
  data: T;
}

export interface CapsuleAIAnalysis {
  rootCause: string;
  explanation: string;
  suggestedFix: string;
  confidence: 'high' | 'medium' | 'low';
  codeChange?: string;
}

export interface BugCapsule {
  id: string;
  source: BugSource;
  createdAt: number;
  timestamp?: number;
  sessionId: string;
  status: BugStatus;
  error: BugError;
  events: BugEvent[];
  state?: Record<string, unknown> | null;
  network?: NetworkEntry[] | null;
  environment: EnvironmentInfo;
  workspaceId?: string;
  applicationId?: string;
  sourceContext?: Array<{
    file: string;
    line: number;
    code: string;
    column?: number;
  }>;
  git?: {
    branch?: string;
    commit?: string;
    dirty?: boolean;
    diffHunk?: string;
    changedFiles?: string[];
  };
  aiAnalysis?: CapsuleAIAnalysis;
}
```

### Complete Example JSON Payload

```json
{
  "id": "cap-9b1c8f42-7e2a-4c12-8e6d-91a0c8b35f21",
  "source": "production",
  "createdAt": 1741872000000,
  "timestamp": 1741872000000,
  "sessionId": "ses-3d84f291-a1b2-4c3d",
  "status": "detected",
  "workspaceId": "workspace-usr_987123",
  "applicationId": "app-bytecart-prod",
  "error": {
    "name": "KeyError",
    "message": "'payment'",
    "stack": "Traceback (most recent call last):\n  File \"/app/server/app/services/payment_service.py\", line 42, in process_payment\n    payment_id = response['payment']['id']\nKeyError: 'payment'",
    "locations": [
      {
        "file": "server/app/services/payment_service.py",
        "line": 42,
        "column": 18,
        "functionName": "process_payment"
      }
    ]
  },
  "events": [
    {
      "id": "evt-01",
      "sessionId": "ses-3d84f291-a1b2-4c3d",
      "timestamp": 1741871995000,
      "type": "navigation",
      "data": { "to": "/products/wireless-headphones" }
    },
    {
      "id": "evt-02",
      "sessionId": "ses-3d84f291-a1b2-4c3d",
      "timestamp": 1741871996200,
      "type": "click",
      "data": { "target": "button#add-to-cart", "text": "Add to Cart" }
    },
    {
      "id": "evt-03",
      "sessionId": "ses-3d84f291-a1b2-4c3d",
      "timestamp": 1741871998100,
      "type": "input",
      "data": { "target": "input#coupon", "value": "SAVE20" }
    },
    {
      "id": "evt-04",
      "sessionId": "ses-3d84f291-a1b2-4c3d",
      "timestamp": 1741871999000,
      "type": "click",
      "data": { "target": "button#checkout", "text": "Pay Now" }
    },
    {
      "id": "evt-05",
      "sessionId": "ses-3d84f291-a1b2-4c3d",
      "timestamp": 1741872000000,
      "type": "error",
      "data": { "status": 500, "message": "Internal Server Error" }
    }
  ],
  "state": {
    "cart": {
      "items": [{ "id": "prod_headphones", "price": 149.99, "quantity": 1 }],
      "coupon": "SAVE20",
      "total": 119.99
    },
    "user": { "role": "customer", "authenticated": true }
  },
  "network": [
    {
      "method": "POST",
      "url": "http://localhost:8001/api/payment",
      "status": 500,
      "duration": 182,
      "timestamp": 1741871999818
    }
  ],
  "environment": {
    "platform": "Linux x86_64",
    "userAgent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36",
    "appVersion": "1.0.0",
    "url": "http://localhost:5173/checkout",
    "screenWidth": 1920,
    "screenHeight": 1080,
    "language": "en-US"
  }
}
```

---

## Part 8 — Replay Implementation Explained

### Discrete Event Telemetry vs. Video Recording

Traditional session replay tools often record DOM mutations or stream compressed video canvases (e.g. mp4, webm). This approach has significant drawbacks:
- **High Bandwidth & Storage Overhead**: Multi-megabyte payloads for short sessions.
- **Opacity**: Pixels cannot be queried, filtered, or correlated with Git commits or stack traces.
- **Privacy Liabilities**: Sensitive customer input can accidentally leak via visual capture.

**Ctrl+Z for Bugs implements Event Timeline Reconstruction:**

```text
Visual Video Streaming                Ctrl+Z Discrete Event Telemetry
┌─────────────────────────┐           ┌────────────────────────────────┐
│ Screen Pixels (MBs)     │           │ Causal JSON Sequence (<50KB)   │
│ Cannot inspect state    │    VS     │ Structured state snapshots     │
│ Blurred text            │           │ Recursive sensitive key filter │
│ Video player required   │           │ Step-by-step interactive scrub │
└─────────────────────────┘           └────────────────────────────────┘
```

### Timeline Reconstruction Mechanism

When a developer clicks **Replay Failure** in the Dashboard or runs `ctrlplusz.replayLastBug` in VS Code:
1. The replay viewer requests the capsule's discrete event sequence via `POST /api/capsules/{id}/replay`.
2. The UI reconstructs an interactive playback timeline:
   - **Step forward / backward**: Scrub through individual user clicks, inputs, and navigations.
   - **Pre-crash state inspection**: View exactly what was in the client store at Step N-1.
   - **Network correlation**: Inspect failed HTTP requests linked to the exact UI button click that triggered them.

---

## Part 9 — AI Services & Credits System

### 1. AI Provider Engine

The AI subsystem is located in `backend/services/ai_service.py`. It uses an **OpenAI-compatible client** (`OpenAICompatibleProvider`) that dispatches completions to any conforming chat completions endpoint.

- **Active Local Development Provider**: In this repository's default configuration (`backend/.env`), AI analysis is configured to run via **Groq**:
  - `GROQ_API_KEY`: Defined in `backend/.env`
  - `GROQ_MODEL`: `openai/gpt-oss-120b` (or `llama3-8b-8192`)
- **Supported Alternate Providers**: The provider abstraction in `backend/services/ai_service.py` natively supports other backends when corresponding environment variables are supplied:
  - **OpenAI**: Configured via `OPENAI_API_KEY` and `OPENAI_MODEL` (default: `gpt-4o-mini`).
  - **Google Gemini**: Configured via `GEMINI_API_KEY` (using Gemini's OpenAI-compatible endpoint).
  - **Custom OpenAI-compatible endpoints**: Configured via `CTRLPLUSZ_AI_API_KEY` and `CTRLPLUSZ_AI_BASE_URL`.
  - **Mock Provider**: Enabled when `CTRLPLUSZ_AI_MOCK=true` (returns static test fixtures for offline development).

### 2. Analysis Output Contract

The AI service enforces a strict JSON schema:

```json
{
  "rootCause": "<Concise 1-2 sentence description of what failed>",
  "explanation": "<Clear explanation of why this error occurred>",
  "suggestedFix": "<Actionable instructions for the developer>",
  "confidence": "high | medium | low",
  "codeChange": "<Exact code replacement snippet or diff>"
}
```

### 3. Credit Model & Costs

Core debugging features are **completely free**:
- Capsule ingestion, storage, and filtering: **Free**
- Replay timeline navigation: **Free**
- Error cards, network cards, and environment cards: **Free**
- Dev ↔ Prod correlation matching: **Free**
- Viewing existing AI analyses: **Free**

Triggering **new AI operations** deducts credits from the user's workspace balance:

| Operation | Credit Cost | Description |
|---|---:|---|
| `root_cause` | **1 credit** | Identify core failure reason from error & source |
| `suggested_fix` | **1 credit** | Plain-English remediation instructions |
| `code_diff` | **2 credits** | Generates concrete replacement code diff |
| `full_analysis` | **5 credits** | Complete root cause, explanation, diff, and test hints |

### 4. Atomic Balance Transactions & Automatic Refunds

Located in `backend/services/billing_service.py`:
- Deductions execute atomically via MongoDB `$inc` with a balance floor check:
  ```python
  wallets_col.find_one_and_update(
      {"userId": user_id, "balance": {"$gte": amount}},
      {"$inc": {"balance": -amount}},
      return_document=True
  )
  ```
- If the user has insufficient credits, the API immediately returns HTTP `402 Payment Required`.
- **Automatic Balance Refund**: If the external AI provider fails or times out, the backend automatically refunds the deducted credits to the user's wallet with transaction type `refund`.

---

## Part 10 — Algorand Micropayments (TestNet Only)

> [!WARNING]
> **TestNet Demonstration Only**:
> All payment functionality in Ctrl+Z for Bugs is strictly implemented for the **Algorand TestNet**.
> - The backend enforces `config.ALGORAND_NETWORK == "testnet"` and rejects any transaction not matching the TestNet genesis hash (`SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI=`).
> - Payments use simulated TestNet ALGO obtained from free community dispensers.
> - **NEVER** use real mainnet ALGO or production wallet seeds.

### 1. Network Specifications

- **Network**: Algorand TestNet
- **Algod Node**: `https://testnet-api.algonode.cloud`
- **Genesis Hash**: `SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI=`
- **Platform Receiver Address**: `2VUXHYQGHVNANQP7D4BGRVOFKKPZX4XDCF3YXH25WSHZVCTHWOIAGPSVQ4`

### 2. Available Credit Packs

| Pack ID | Credits Included | Price (microALGO) | Display Price |
|---|---:|---:|---:|
| `starter` | **1 credit** | 1,000,000 microALGO | **1.0 ALGO** |
| `builder` | **5 credits** | 5,000,000 microALGO | **5.0 ALGO** |
| `team` | **20 credits** | 20,000,000 microALGO | **20.0 ALGO** |

### 3. Payment Execution Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as Dashboard UI
    participant Pera as Pera Wallet Connect
    participant Node as Algorand TestNet (Algod)
    participant Backend as FastAPI (:8000)

    User->>Browser: Selects "builder" pack (5 ALGO)
    Browser->>Backend: POST /api/credits/purchase { pack: "builder" }
    Backend->>Node: algod_client.suggested_params()
    Backend-->>Browser: Returns suggestedParams + receiver address

    Browser->>Pera: Requests transaction signing
    User->>Pera: Confirms and signs 5.0 ALGO payment
    Pera-->>Browser: Returns signed transaction bytes

    Browser->>Node: algodClient.sendRawTransaction(signedTxn)
    Node-->>Browser: Returns transactionId
    Browser->>Node: algosdk.waitForConfirmation(txId, 4)
    Node-->>Browser: Transaction confirmed in Round R

    Browser->>Backend: POST /api/credits/payments/verify
    Note over Browser,Backend: { transactionId, packId, walletAddress }

    Backend->>Node: algod_client.pending_transaction_info(txId)
    Backend-->>Backend: Verifies: type == 'pay', sender, receiver, amount, testnet genesisHash
    Backend-->>Backend: Idempotency check in 'payments' collection
    Backend-->>Backend: Adds 5 credits to wallet & creates 'credit_transactions' record
    Backend-->>Browser: Returns HTTP 200 { success: true }
    Browser->>Browser: Updates credits display
```

---

## Part 11 — Security & Data Privacy

The SDK and backend incorporate a multi-stage data protection pipeline designed to sanitize and redact known sensitive customer data patterns (passwords, tokens, API keys, cookies, payment credentials) before transmission and ingestion.

### 1. Client-Side Sanitization (`sdk/src/sanitize.ts`)

Before any capsule is dispatched over the network, all object keys are recursively evaluated against the sensitive key dictionary:

```typescript
const SENSITIVE_KEYS = new Set([
  'password', 'passwd', 'token', 'apikey', 'authorization',
  'cookie', 'secret', 'credential', 'credentials', 'auth',
  'ssn', 'cvv', 'cardnumber'
]);
```

- Keys matching these patterns (case-insensitive, ignoring hyphens and underscores) have their values replaced with `[REDACTED]`.
- Circular object references are resolved using a `WeakSet` to prevent infinite loops (`[Circular]`).
- Maximum serialization depth is capped at 10 levels (`[MAX_DEPTH]`).

> [!NOTE]
> **Heuristic Scope**: Client-side sanitization performs recursive keyword matching against standard credential and token fields. Developers must avoid deliberately logging unredacted sensitive customer payloads in custom state providers.

### 2. Server-Side Redaction (`backend/services/sanitizer.py`)

As a defense-in-depth measure, incoming payloads pass through `sanitize_data()` on the backend before insertion into MongoDB:

```python
SENSITIVE_KEY_PATTERNS = {
    "password", "passwd", "secret", "token", "api_key",
    "apikey", "authorization", "cookie", "private_key",
    "access_token", "refresh_token"
}
```

### 3. API Key Security & Separation

- **No Secrets in Code**: Environment files (`.env`, `.env.local`) are strictly git-ignored.
- **Masked Keys**: Application API keys are masked as `brk_****************abcd` in API responses after initial generation.
- **Local Dev vs. Prod**: Development and production capsules are partitioned by the `source` field (`development` vs `production`).

---

## Part 12 — ByteCart Reference Implementation

The monorepo includes a reference e-commerce application located in **`demo/bytecart/`**. It demonstrates a realistic, deterministic full-stack payment crash.

### Application Layout

- **Frontend (`demo/bytecart/client`)**: React 19, Vite, Tailwind CSS, instrumented with `@ctrlplus/bug-replay-sdk`. Runs on port **`5173`**.
- **Backend (`demo/bytecart/server`)**: Python FastAPI payment service. Runs on port **`8001`**.

### The Intentional Failure

The failure is deterministic and located in `demo/bytecart/server/app/services/payment_service.py`:

```python
# Simulated payment gateway response
response = {
    "paymentIntent": {
        "id": "pi_demo_12345",
        "status": "succeeded"
    }
}

# Intentional response-shape mismatch bug:
if reproduce_bug:
    # BUG: Attempting to access response['payment'] instead of response['paymentIntent']
    payment_id = response["payment"]["id"]  # Raises Python KeyError: 'payment'
else:
    payment_id = response["paymentIntent"]["id"]
```

### Reproducing the Failure Step-by-Step

1. Open ByteCart in your browser at `http://localhost:5173`.
2. Add **Pro Wireless Headphones** to the shopping cart.
3. Open the cart drawer and apply the coupon code **`SAVE20`**.
4. Click **Proceed to Checkout**.
5. Click **Pay Now**.
6. **Result**:
   - The browser receives an HTTP 500 error.
   - The Browser SDK intercepts the unhandled error, gathers preceding clicks and network calls, and sends a Bug Capsule to `http://localhost:8000/api/capsules`.
   - The ByteCart backend prints the full Python `KeyError: 'payment'` traceback to the terminal.
   - The VS Code Extension's `TerminalWatcher` detects the traceback and creates a development capsule, finding a 95% correlation with the production incident.

---

## Part 13 — Local Development Setup

### 1. Prerequisites

- **Node.js**: `v20.x` or `v22.x`
- **pnpm**: `v9.x` or higher
- **Python**: `3.11` or `3.12`
- **MongoDB**: Local MongoDB instance (`mongodb://localhost:27017`) or MongoDB Atlas connection URI
- **VS Code**: `^1.90.0` (for extension development)

### 2. Repository Installation

Clone the repository and install all monorepo dependencies:

```bash
# Install workspace dependencies across SDK, dashboard, extension, and demo
pnpm install
```

### 3. Step-by-Step Service Startup

Open dedicated terminal windows for each service:

#### Terminal 1 — Core FastAPI Backend (:8000)

```bash
cd backend

# Create and activate virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start FastAPI server on port 8000
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Verify backend health at `http://localhost:8000/health`.

#### Terminal 2 — Next.js Dashboard (:3000)

```bash
cd dashboard

# Start Next.js development server (Webpack mode configured for Base UI compatibility)
pnpm dev
```

Open the dashboard in your browser at `http://localhost:3000`.

#### Terminal 3 — ByteCart Backend (:8001)

```bash
cd demo/bytecart

# Create and activate virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r server/requirements.txt

# Start ByteCart server on port 8001
uvicorn server.app.main:app --host 0.0.0.0 --port 8001 --reload
```

*(Alternatively, run `pnpm run dev:server` from `demo/bytecart`).*

#### Terminal 4 — ByteCart Frontend (:5173)

```bash
cd demo/bytecart

# Start Vite dev server on port 5173
pnpm dev
```

Open ByteCart at `http://localhost:5173`.

### 4. Root Convenience Scripts

The root `package.json` provides convenience shortcuts:

| Command | Action |
|---|---|
| `npm run dev` | Starts the FastAPI backend (`npm run backend:start`) |
| `npm run backend:start` | Runs `uvicorn main:app --reload` in `backend/` |
| `npm run backend:test` | Runs `pytest backend/` |
| `npm run sdk:build` | Compiles `@ctrlplus/bug-replay-sdk` via `tsup` |
| `npm run sdk:test` | Runs vitest tests for `@ctrlplus/bug-replay-sdk` |
| `npm run sdk:typecheck` | Runs `tsc --noEmit` on the SDK |
| `npm run extension:compile` | Compiles extension via esbuild |
| `npm run extension:package` | Builds `.vsix` package for the extension |
| `npm run demo:bug` | Runs local demo reproduction script (`node examples/demo-bug.js`) |
| `npm run demo:seed` | Seeds sample demo capsules into the backend |

### 5. Running Verification Test Suites

```bash
# Run SDK unit tests (88 Vitest tests)
pnpm --filter @ctrlplus/bug-replay-sdk test:run

# Build and verify extension bundle
cd extension && node esbuild.js

# Build and verify dashboard production compilation
pnpm --filter my-project build
```

---

## Part 14 — Configuration Reference

### Backend Configuration (`backend/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGODB_URI` | **Yes** | `mongodb://localhost:27017` | MongoDB Atlas or local MongoDB connection URI |
| `DATABASE_NAME` | No | `bug_replay` | Target database name |
| `PORT` | No | `8000` | HTTP port for the FastAPI server |
| `HOST` | No | `0.0.0.0` | Bind host address |
| `CORS_ORIGINS` | No | `http://localhost:3000,...` | Allowed CORS origins (comma-delimited) |
| `GROQ_API_KEY` | Conditional | `""` | API key for Groq AI inference |
| `GROQ_MODEL` | No | `openai/gpt-oss-120b` | Model identifier for Groq provider |
| `ALGORAND_NETWORK` | No | `testnet` | Target Algorand network (`testnet`) |
| `ALGORAND_ALGOD_URL` | No | `https://testnet-api.algonode.cloud` | Algod API node URL |
| `ALGORAND_ALGOD_TOKEN` | No | `""` | Algod authentication token |
| `ALGORAND_RECEIVER_ADDRESS` | No | *(Platform TestNet Address)* | Wallet address receiving ALGO payments |

### Dashboard Configuration (`dashboard/.env.local`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | **Yes** | `http://localhost:8000` | URL of the core FastAPI backend service |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | `""` | Supabase project URL for user authentication |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Yes** | `""` | Supabase public anon key |

### ByteCart Configuration (`demo/bytecart/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_CTRL_Z_API_URL` | No | `http://localhost:8000/api` | Target endpoint for Browser SDK telemetry |
| `VITE_CTRL_Z_API_KEY` | No | `demo-key` | Application key for telemetry authentication |

### VS Code Extension Settings

| Setting Key | Default | Description |
|---|---|---|
| `ctrlplusz.backendUrl` | `http://localhost:8000` | URL of the central Ctrl+Z for Bugs backend |
| `ctrlplusz.apiKey` | `""` | API key for synchronizing local bug capsules |

---

## Part 15 — Troubleshooting Guide

### 1. Dashboard Shows "Failed to Fetch" at `authFetch`
- **Root Cause**: The Next.js dashboard is attempting to reach the FastAPI backend, but either the backend is offline or `NEXT_PUBLIC_API_URL` is pointing to an incorrect host or port.
- **Resolution**:
  1. Confirm FastAPI is running on `http://localhost:8000` by visiting `http://localhost:8000/health`.
  2. Ensure `dashboard/.env.local` has `NEXT_PUBLIC_API_URL=http://localhost:8000`.
  3. Restart the Next.js development server (`pnpm dev`).

### 2. Next.js Hydration Mismatch: `--pera-wallet-vh`
- **Root Cause**: When `@perawallet/connect` evaluates in the browser, it mutates the root `<html>` DOM element by injecting an inline CSS variable (`style="--pera-wallet-vh: ...px"`) used to calculate mobile viewport height units. Because Next.js server-renders HTML without this client-injected attribute, React's hydration reconciliation detects an attribute mismatch (`style={{--pera-wallet-vh:"8.25px"}}` on client vs `style=""` on server).
- **Targeted Mitigation**:
  The resolution is targeted directly to this integration:
  1. Add `suppressHydrationWarning` to the root `<html>` tag in `dashboard/app/layout.tsx`. This suppresses top-level attribute mismatch warnings on the document root without disabling hydration validation inside application components.
  2. In `dashboard/components/billing-settings.tsx`, load `@perawallet/connect` dynamically on client mount:
     ```typescript
     async function getPeraWallet(): Promise<PeraWalletConnect> {
       if (typeof window === "undefined") {
         throw new Error("PeraWalletConnect is only available in browser environments");
       }
       if (!peraWalletInstance) {
         const { PeraWalletConnect } = await import("@perawallet/connect");
         peraWalletInstance = new PeraWalletConnect({ shouldShowSignTxnToast: true, chainId: 416002 });
       }
       return peraWalletInstance;
     }
     ```

### 3. Base UI Module Resolution Error: `Can't resolve '@base-ui/react/button'`
- **Root Cause**: Next.js App Router Turbopack / Webpack module resolution trying to load deep subpaths from `@base-ui/react`.
- **Resolution**:
  Configure module aliases in `dashboard/next.config.mjs` and execute the development server with `next dev --webpack`.

### 4. SDK Rejects Capsule Ingestion with HTTP 401
- **Root Cause**: The SDK is sending capsules without an `X-API-Key` header, or the API key does not match any registered application in MongoDB.
- **Resolution**:
  1. Open the dashboard at `http://localhost:3000/applications`.
  2. Copy the active API key (`brk_...`).
  3. Pass it to `new BugReplay({ apiKey: 'brk_...', ... })`.

### 5. Pera Wallet Fails to Connect
- **Root Cause**: The Pera Wallet app is set to Algorand MainNet, or network connectivity to the TestNet Algod node is blocked.
- **Resolution**:
  1. In the Pera Wallet mobile app settings, switch the active network from **MainNet** to **TestNet**.
  2. Fund your TestNet account via the [Algorand TestNet Dispenser](https://bank.testnet.algorand.network/).

---

## Part 16 — Future Extensibility

Ctrl+Z for Bugs is built around modular, decoupled protocols designed for seamless extension:

### 1. Custom Telemetry Interceptors
You can extend `@ctrlplus/bug-replay-sdk` with custom domain monitors:
- **WebSocket Monitor**: Intercept and record inbound/outbound real-time socket frames.
- **IndexedDB State Snapshots**: Record snapshots of offline client databases before crash events.

### 2. Framework Adapters
While ByteCart demonstrates React/Vite integration, the SDK is 100% framework-agnostic. Pre-packaged wrappers can be authored for:
- **Vue.js**: A Vue 3 plugin providing an `errorHandler` hook and Pinia store serialiser.
- **Angular**: An `ErrorHandler` service provider capturing NgRx state slices.
- **SvelteKit**: A client-side hooks wrapper intercepting `handleError`.

### 3. CI/CD & Automated Verification Pipeline
The platform's verification model can be integrated into GitHub Actions or GitLab CI:
1. When a PR is submitted claiming to fix a Bug Capsule (`Fixes #cap-123`), CI retrieves the capsule reproduction parameters from `GET /api/capsules/{id}`.
2. A headless Playwright test simulates the user events recorded in the capsule timeline.
3. If the test passes without throwing the recorded exception, the CI step calls `PATCH /api/capsules/{id}` with `status: "verified"`.

---

<p align="center">
  <strong>CTRL + Z FOR BUGS</strong><br/>
  <em>Turn production bugs into replayable evidence packages.</em>
</p>
