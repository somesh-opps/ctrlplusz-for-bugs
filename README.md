# 🐛 Ctrl+Z for Bugs — Bug Replay

<p align="center">
  <strong>Turn production bugs into replayable evidence packages.</strong><br/>
  Capture what happened. Correlate it with development context. Understand the failure. Replay the timeline. Move toward the fix.
</p>

<p align="center">
  <a href="#-quick-start">Quick Start</a> •
  <a href="docs/DEVELOPER_GUIDE.md"><strong>Developer Guide (Full Spec)</strong></a> •
  <a href="#-why-bug-replay">Why Bug Replay?</a> •
  <a href="#-core-workflow">Core Workflow</a> •
  <a href="#-features">Features</a> •
  <a href="#-user-guide">User Guide</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-local-development">Local Development</a>
</p>

---

> 📖 **Official Developer Integration Guide**: For exhaustive documentation on Browser SDK integration, VS Code extension setup, data contracts, AI credit mechanics, Algorand payments, and troubleshooting, read the **[Comprehensive Developer Guide (docs/DEVELOPER_GUIDE.md)](docs/DEVELOPER_GUIDE.md)**.

---

## ⚡ Quick Start

### 1. Install Monorepo Dependencies
```bash
pnpm install
```

### 2. Start Core Services
```bash
# Terminal 1: Core FastAPI Backend (:8000)
cd backend && uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2: Next.js Dashboard (:3000)
cd dashboard && pnpm dev

# Terminal 3: ByteCart Backend (:8001)
cd demo/bytecart && .venv/bin/uvicorn server.app.main:app --host 0.0.0.0 --port 8001 --reload

# Terminal 4: ByteCart Frontend (:5173)
cd demo/bytecart && pnpm dev
```

### 3. Service URLs
- **Next.js Dashboard**: `http://localhost:3000`
- **FastAPI API & Docs**: `http://localhost:8000` (docs at `/docs`)
- **ByteCart Storefront**: `http://localhost:5173`
- **ByteCart Payment Server**: `http://localhost:8001`

## ✨ What is Ctrl+Z for Bugs?

**Ctrl+Z for Bugs** is a debugging platform designed to solve a common developer problem:

> **A bug happens in production, but you cannot reproduce it locally.**

Instead of giving developers only an error message, Bug Replay packages the evidence surrounding a failure into a structured **Bug Capsule**.

A Bug Capsule can contain:

- 🧑‍💻 User interactions
- 🧭 Navigation history
- 🌐 Network activity
- 🧠 Captured state
- 💥 Errors and exceptions
- 🖥️ Browser/runtime environment
- 🔗 Session information
- 🧩 Development-side source context
- 🌿 Git context
- 🤖 AI-generated investigation results

This turns a production failure from:

```text
"Something went wrong."
```

into:

```text
"What happened → why it happened → where it happened → how to investigate it → how to replay it"
```

---

## 🎯 Why Bug Replay?

Traditional error monitoring is excellent at telling you **that something failed**.

Bug Replay focuses on the next question:

> **"What exactly happened before the failure, and how do I investigate it?"**

| Traditional Error Tracking | Ctrl+Z for Bugs |
|---|---|
| Error / exception | Error + surrounding evidence |
| Stack trace | Replayable timeline |
| Basic metadata | Actions, navigation, state, network & environment |
| Production signal | Production + development context |
| Find the error | Investigate the failure |
| Monitoring | Debugging workflow |

The goal is simple:

**If you can't reproduce a bug, replay it.**

---

# 🔄 Core Workflow

```text
┌──────────────┐
│ User action  │
└──────┬───────┘
       ↓
┌──────────────────────┐
│ Browser SDK captures │
│ actions/state/network│
│ errors/environment   │
└──────────┬───────────┘
           ↓
┌──────────────────────────┐
│       Bug Capsule        │
│                          │
│ Error + Events + State   │
│ Network + Environment    │
│ Session + App metadata   │
└──────────┬───────────────┘
           ↓
┌──────────────────────────┐
│ Development correlation │
│                          │
│ VS Code extension        │
│ Terminal + source + Git  │
└──────────┬───────────────┘
           ↓
┌──────────────────────────┐
│ AI investigation         │
│ Root cause + fix         │
└──────────┬───────────────┘
           ↓
┌──────────────────────────┐
│ Replay & investigation   │
└──────────────────────────┘
```

### The five-step story

**CAPTURE → CORRELATE → UNDERSTAND → REPLAY → FIX**

---

# 🚀 Features

## 📦 Bug Capsules

A **Bug Capsule** is the central debugging artifact.

It brings together the evidence required to investigate a failure:

```text
Bug Capsule
├── Error
├── Events
├── State
├── Network
├── Environment
├── Session
├── Application
├── Development Context
├── Git Context
└── AI Analysis
```

## 🎬 Replay

Replay the recorded event timeline to understand the sequence leading to a failure.

Example:

```text
Page Load
   ↓
Click "Buy"
   ↓
Navigate to Checkout
   ↓
Submit Payment
   ↓
Payment Request
   ↓
500 Response
   ↓
Error
```

Replay is focused on reconstructing the **debugging timeline**, not pretending to be a pixel-perfect video recorder.

## 🌐 Browser SDK

The browser SDK captures production-side evidence such as:

- Clicks
- Navigation
- Network activity
- Errors
- Unhandled promise rejections
- State snapshots
- Environment information
- Session information

It also includes sanitization and redaction safeguards to reduce the risk of collecting sensitive values.

## 🧩 VS Code Extension

The development-side extension captures information that a browser cannot know:

- Terminal failures
- Stack traces
- Source context
- Git branch / commit context
- Development failure information

This allows Bug Replay to connect:

```text
PRODUCTION FAILURE
       ↕
DEVELOPMENT FAILURE
```

and move from **"the user experienced an error"** toward **"this is the code path associated with it."**

## 🤖 AI Investigation

Bug Replay includes an OpenAI-compatible AI provider layer for investigation workflows.

The provider architecture supports configurable backends including:

- OpenAI-compatible APIs
- Gemini
- OpenRouter
- Groq
- Ollama

AI capabilities can be used for:

- Root-cause analysis
- Suggested fixes
- Code-diff style guidance
- Full investigation workflows

> AI output is investigative assistance, not a guaranteed proof of causality.

## 🔐 Authentication & Application Isolation

The dashboard uses authenticated workspaces so users can work with their own applications and bug data.

The system is designed around:

```text
User
  ↓
Workspace
  ↓
Application
  ↓
API Key
  ↓
Bug Capsules
```

## 💳 Credit-Based AI Usage

AI features use a credit-based model rather than a traditional monthly subscription.

Core debugging functionality can include capsule ingestion, error detection, correlation, replay timeline, environment/Git information, investigation, and viewing existing AI results.

Example demo configuration:

| AI operation | Credits |
|---|---:|
| Root Cause | 1 |
| Suggested Fix | 1 |
| Code Diff | 2 |
| Full Analysis | 5 |

> The backend is authoritative for pricing and credit consumption.

## 🪙 Algorand Payments

The project includes a **TestNet-only** payment flow for purchasing credit packs.

```text
Pera Wallet
    ↓
Algorand TestNet transaction
    ↓
FastAPI verification
    ↓
MongoDB transaction ledger
    ↓
Credits added to wallet
```

> This is a demo/payment integration using Algorand TestNet. Never use production funds for testing.

---

# 🧪 Demo Scenario — ByteCart

The included demo application can intentionally reproduce a backend checkout failure.

The failure is designed around a response-shape mismatch:

```python
payment_id = response["payment"]["id"]
```

while the simulated provider returns data under:

```python
response["paymentIntent"]
```

This results in a Python `KeyError` and a failed payment request.

Bug Replay turns that failure into evidence that can be investigated from the dashboard.

---

# 👨‍💻 User Guide

## 1. Sign up / log in

Open the Bug Replay dashboard and authenticate with your account.

After login, you enter your workspace.

## 2. Add an application

Go to:

```text
Applications
```

Create an application and provide the application information requested by the dashboard.

Use the generated application credentials when configuring telemetry.

## 3. Connect the Browser SDK

The Browser SDK (`@ctrlplus/bug-replay-sdk`) is maintained as an internal workspace package under `sdk/`.

Within this monorepo (such as in `demo/bytecart/`), consume it via the workspace protocol:

```json
"@ctrlplus/bug-replay-sdk": "workspace:*"
```

For external applications, build the package locally (`pnpm --filter @ctrlplus/bug-replay-sdk build`) and install via local path reference, or see the [Developer Guide](docs/DEVELOPER_GUIDE.md#part-3--browser-sdk-integration-guide) for full details.

Then initialize it in your application:

## 4. Trigger a failure

Run your application and reproduce a bug.

For the ByteCart demo:

```text
Open product
   ↓
Go to checkout
   ↓
Click Pay
   ↓
Intentional backend failure
```

The SDK captures the surrounding browser evidence.

## 5. Open Bug Capsules

In the dashboard:

```text
Bug Capsules
```

Open the newly created capsule.

Inspect:

- Error
- Events
- Network
- Environment
- Metadata
- Replay timeline
- AI investigation
- Development context, when linked

## 6. Replay the bug

Use the replay section to inspect the recorded sequence of events.

Questions the timeline helps answer:

```text
What did the user do?
What happened before the failure?
What request failed?
What state existed at the time?
```

## 7. Connect development context

For development-side failures, use the VS Code extension.

The extension can capture:

```text
Terminal error
      ↓
Stack trace
      ↓
Source context
      ↓
Git context
      ↓
Bug Capsule
```

When correlation succeeds, the dashboard can show the relevant development-side context.

## 8. Run AI investigation

Use the available AI analysis actions on the Bug Capsule.

Depending on the selected operation, the system can produce:

```text
Root Cause
Suggested Fix
Code Diff guidance
Full Analysis
```

AI operations consume credits according to the backend configuration.

---

# 🏗️ Architecture

## Production system

```text
                         ┌─────────────────┐
                         │   Demo / App     │
                         │    (ByteCart)    │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │ Browser SDK     │
                         │ TypeScript      │
                         └────────┬────────┘
                                  │ telemetry
                                  ▼
                         ┌─────────────────┐
                         │ FastAPI :8000   │
                         │ API / Services  │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │ MongoDB Atlas   │
                         └────────┬────────┘
                                  │
                                  ▼
                         ┌─────────────────┐
                         │ Next.js :3000   │
                         │ Dashboard       │
                         └─────────────────┘
```

## Development-side system

```text
┌─────────────────────┐
│ VS Code             │
│                     │
│ Terminal error      │
│ Source context      │
│ Git context         │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ Development Capsule │
└──────────┬──────────┘
           │
           ▼
    Correlation Layer
           │
           ▼
┌─────────────────────┐
│ Production Capsule  │
└─────────────────────┘
```

---

# 🗂️ Project Structure

Simplified repository structure:

```text
.
├── sdk/
│   └── src/
│       ├── capture.ts
│       ├── client.ts
│       ├── environment.ts
│       ├── errors.ts
│       ├── events.ts
│       ├── network.ts
│       ├── sanitize.ts
│       ├── state.ts
│       ├── types.ts
│       └── index.ts
│
├── packages/
│   └── shared/
│       └── src/
│           └── capsule.ts
│
├── backend/
│   └── ...
│
├── dashboard/
│   └── ...
│
├── extension/
│   └── ...
│
└── README.md
```

> Directory names may vary slightly depending on the current repository layout.

---

# ⚙️ Local Development

## Prerequisites

- Node.js
- npm
- Python
- MongoDB Atlas or compatible MongoDB
- Git
- VS Code
- Optional: Pera Wallet for the Algorand TestNet demo
- AI provider/API key for live AI analysis

## 1. Clone

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd <YOUR_REPOSITORY_DIRECTORY>
```

## 2. Configure environment variables

Create the environment files required by each component.

Example AI configuration:

```env
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b
```

Example dashboard configuration:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

Example Algorand TestNet configuration:

```env
ALGORAND_NETWORK=testnet
ALGORAND_ALGOD_URL=https://testnet-api.algonode.cloud
ALGORAND_ALGOD_TOKEN=
ALGORAND_RECEIVER_ADDRESS=
```

**Never commit real secrets to GitHub.**

## 3. Start the backend

The main FastAPI backend runs on:

```text
http://localhost:8000
```

## 4. Start the dashboard

The Next.js dashboard runs on:

```text
http://localhost:3000
```

## 5. Start ByteCart

```text
ByteCart backend → :8001
ByteCart frontend → :5173
Bug Replay API   → :8000
Bug Replay UI    → :3000
```

This separation is intentional.

---

# 🛡️ Security & Privacy

The SDK is designed to make telemetry useful without blindly collecting everything.

Sanitization/redaction logic protects values associated with sensitive fields such as:

```text
password
token
apiKey
authorization
cookie
secret
```

Application owners should still review telemetry collection and avoid sending sensitive data that is not required for debugging.

Never commit:

```text
.env
.env.local
API keys
wallet private keys
database credentials
access tokens
passwords
```

---

# 🔌 API Overview

Capsule APIs:

```text
POST   /api/capsules
GET    /api/capsules
GET    /api/capsules/{id}
PATCH  /api/capsules/{id}
DELETE /api/capsules/{id}

GET    /api/capsules/compare/{a}/{b}
POST   /api/capsules/{id}/replay
```

Credit APIs:

```text
GET  /api/credits/balance
GET  /api/credits/transactions
POST /api/credits/purchase
```

Authentication and application management are handled by the project's current auth/application layer.

---

# 🧠 Design Principles

### Evidence over guesswork

Preserve the context around the failure rather than reducing everything to a single error message.

### Production and development are different worlds

The browser observes the user's experience.

The development environment observes:

- source
- terminal output
- Git
- local stack traces

Both are valuable, but they should not be confused.

### AI is an investigation assistant

AI accelerates debugging; evidence remains the foundation.

### Replay is reconstruction

Replay helps developers understand the sequence of events that led to the failure.

---

# 🏆 Hackathon Context

Ctrl+Z for Bugs was built as a developer-focused debugging platform around the idea of making hard-to-reproduce bugs easier to investigate.

The project combines:

```text
Browser telemetry
+
Development tooling
+
Bug correlation
+
Replay
+
AI investigation
+
Application isolation
+
Usage-based AI credits
```

---

# 📌 Current Demo Stack

| Layer | Technology |
|---|---|
| Dashboard | Next.js |
| UI | React / TypeScript |
| Browser SDK | TypeScript |
| Main API | FastAPI |
| Demo API | FastAPI |
| Database | MongoDB Atlas |
| Authentication | Supabase |
| AI Provider Layer | OpenAI-compatible |
| Development Tooling | VS Code Extension |
| Payments | Algorand TestNet |
| Wallet | Pera |

---

# 🚧 Roadmap

- [ ] Richer production ↔ development correlation
- [ ] More advanced replay controls
- [ ] Better source-context visualization
- [ ] Expanded AI debugging workflows
- [ ] Team collaboration features
- [ ] Production deployment hardening
- [ ] Broader SDK framework support
- [ ] More observability integrations

---

# 🤝 Contributing

Contributions, ideas, bug reports and improvements are welcome.

```bash
git checkout -b feature/your-feature
git add .
git commit -m "feat: describe your change"
git push origin feature/your-feature
```

Then open a Pull Request.

Before submitting a PR:

- keep secrets out of commits
- add/update tests where appropriate
- keep changes focused
- document new configuration

---

# 📄 License

Add the project's chosen license here.

For example:

```text
MIT License
```

if the repository is intended to be released under MIT.

---

<p align="center">
  <strong>CTRL + Z FOR BUGS</strong><br/>
  <em>If you can't reproduce it, replay it.</em>
</p>
