# BUG REPLAY — Backend Service

> AI-Powered Failure Intelligence Platform  
> **DETECT → UNDERSTAND → REPLAY → FIX → VERIFY**

BUG REPLAY acts as the central Event Pipeline and Bug Capsule storage service. It ingests failure signals from two distinct sources:
1. **Development**: VS Code Extension (terminal errors, compiler warnings, stack traces, Git context, file modifications).
2. **Production**: Client SDK (application exceptions, user action timelines, network requests/responses, environment details).

The backend validates, sanitizes, and persists these signals as canonical **Bug Capsules** in MongoDB Atlas, making them immediately available for deterministic replay, AI root-cause analysis, and the developer dashboard.

---

## 🏗️ Architecture

```
Developer Environment                        Production Application
        ↓                                              ↓
VS Code Extension                                 Client SDK
        │                                              │
        └──────────────────────┬───────────────────────┘
                               │ POST /api/capsules/
                               ▼
            ┌──────────────────────────────────────┐
            │           FASTAPI BACKEND            │
            │                                      │
            │        Core Event Pipeline           │
            │                  ↓                   │
            │      Sensitive Data Sanitizer        │
            │                  ↓                   │
            │         Pydantic Validation          │
            │                  ↓                   │
            │        MongoDB Atlas Storage         │
            └──────────────────┬───────────────────┘
                               │
                ┌──────────────┴──────────────┐
                ▼                             ▼
          Replay Engine                   AI Engine
                │                             │
                └──────────────┬──────────────┘
                               ▼
                      Developer Dashboard
```

---

## 🛠️ Tech Stack

- **Language**: Python 3.11+
- **Framework**: FastAPI
- **ASGI Server**: Uvicorn
- **Database**: MongoDB Atlas via PyMongo (Stable API v1)
- **Validation**: Pydantic v2
- **Configuration**: python-dotenv

---

## 📁 Project Structure

```
backend/
├── .env                 # Local environment secrets (ignored by git)
├── .env.example         # Environment template
├── .gitignore           # Git ignore rules
├── requirements.txt     # Python package dependencies
├── README.md            # Comprehensive documentation
│
├── main.py              # FastAPI application entrypoint & middleware
├── config.py            # Environment configuration loader
├── database.py          # PyMongo client, health checks & indexes
├── models.py            # Pydantic schemas (Bug Capsule, Events, Errors)
├── seed.py              # Demo seed script for realistic mock data
│
├── routes/
│   ├── __init__.py
│   └── capsules.py      # REST endpoints for Bug Capsules
│
└── services/
    ├── __init__.py
    ├── capsule_service.py # Capsule CRUD & business logic
    └── sanitizer.py       # Recursive sensitive key redaction
```

---

## 🚀 Getting Started (Windows & Unix)

### 1. Prerequisites
- Python 3.10+ installed ([python.org](https://www.python.org/))
- MongoDB Atlas cluster connection URI

### 2. Set Up Virtual Environment

**Windows (PowerShell):**
```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
```

### 3. Install Dependencies
```powershell
pip install -r requirements.txt
```

### 4. Configure Environment Variables
Copy `.env.example` to `.env`:
```powershell
cp .env.example .env
```

Edit `backend/.env`:
```env
# MongoDB Atlas Connection String
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority

# Database name
DATABASE_NAME=bug_replay

# Server configuration
HOST=0.0.0.0
PORT=8000

# CORS origins (comma-separated dashboard URLs)
CORS_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:5173
```

### 5. Run the Server
```powershell
python main.py
```
Or directly with Uvicorn:
```powershell
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

The API will be live at:
- **Base API**: `http://localhost:8000/`
- **Health Check**: `http://localhost:8000/health`
- **Interactive Swagger Docs**: `http://localhost:8000/docs`
- **ReDoc Documentation**: `http://localhost:8000/redoc`

---

## 🌱 Seed Demo Data

To populate MongoDB Atlas with realistic development and production capsules (TypeScript error, production 500 deadlock, gateway timeout, and React exception):

```powershell
python seed.py
```

*Note: The seed script uses upsert by ID, so it is safe to run repeatedly.*

---

## 🔒 Privacy & Sanitization

BUG REPLAY automatically runs incoming payloads through a recursive sanitizer prior to database insertion.

Keys matching or containing the following patterns are replaced with `"[REDACTED]"`:
- `password`, `passwd`, `secret`, `token`, `api_key`, `apikey`, `authorization`, `cookie`, `private_key`, `access_token`, `refresh_token`

> [!IMPORTANT]
> **Client-Side Sanitization Best Practice**: While the backend scrubs sensitive data automatically, SDK and VS Code extension clients should also strip proprietary credentials and tokens before transmitting telemetry.

---

## 📡 API Reference & Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Service greeting & API version |
| `GET` | `/health` | Live MongoDB Atlas ping & connectivity status |
| `POST` | `/api/capsules/` | Ingest and create a new Bug Capsule |
| `GET` | `/api/capsules/` | List capsules (filters: `source`, `status`, `limit`, `skip`) |
| `GET` | `/api/capsules/{id}` | Retrieve full details of a specific capsule |
| `PATCH` | `/api/capsules/{id}` | Update capsule fields (`status`, `aiAnalysis`, metadata) |
| `DELETE` | `/api/capsules/{id}` | Permanently delete a capsule |
| `POST` | `/api/capsules/{id}/replay` | Extract structured timeline & state for replay |
| `GET` | `/api/capsules/compare/{a}/{b}` | Compare two capsules (source, error, environment, events) |

---

## 💻 Sample Requests & Payloads

### 1. Ingest Capsule (VS Code Extension / SDK)

`POST http://localhost:8000/api/capsules/`

```json
{
  "source": "development",
  "error": {
    "name": "TypeError",
    "message": "Cannot read properties of undefined (reading 'map')",
    "file": "src/components/UserList.tsx",
    "line": 42,
    "column": 21,
    "stack": "TypeError: Cannot read properties of undefined...\n    at renderList (src/components/UserList.tsx:42:21)"
  },
  "events": [
    {
      "timestamp": 1757570001000,
      "type": "terminal_command",
      "source": "vscode",
      "data": { "command": "npm run dev" }
    },
    {
      "timestamp": 1757570010000,
      "type": "terminal_error",
      "source": "vscode",
      "data": { "output": "error TS2532: Object is possibly 'undefined'." }
    }
  ],
  "gitContext": {
    "repository": "github.com/org/bug-replay",
    "branch": "fix/user-list",
    "commit": "c47d8e20",
    "changedFiles": ["src/components/UserList.tsx"]
  },
  "environment": {
    "os": "Windows 11",
    "runtime": "Node.js",
    "runtimeVersion": "v20.11.0"
  },
  "state": {
    "route": "/users",
    "component": "UserList"
  }
}
```

### 2. List Capsules with Filtering

```bash
# Filter by source
curl "http://localhost:8000/api/capsules/?source=development"

# Filter by lifecycle status
curl "http://localhost:8000/api/capsules/?status=Detected"

# Combined filters with pagination
curl "http://localhost:8000/api/capsules/?source=production&status=Fixed&limit=10&skip=0"
```

### 3. Update Status (Dashboard)

`PATCH http://localhost:8000/api/capsules/demo-dev-001`

```json
{
  "status": "Investigating"
}
```

### 4. Attach AI Analysis (AI Engine)

`PATCH http://localhost:8000/api/capsules/demo-dev-001`

```json
{
  "status": "Fix Proposed",
  "aiAnalysis": {
    "summary": "Property `users` is accessed without verifying nullability.",
    "rootCause": "API returns empty array `data: []` instead of `{ users: [] }`.",
    "evidence": ["UserList.tsx line 42 directly chains .map() on undefined."],
    "suggestedFix": "Change `data.users.map(...)` to `(data?.users ?? []).map(...)`.",
    "confidence": 0.96
  }
}
```

### 5. Replay Event Timeline

`POST http://localhost:8000/api/capsules/demo-dev-001/replay`

Response:
```json
{
  "success": true,
  "capsuleId": "demo-dev-001",
  "replay": {
    "events": [
      {
        "timestamp": 1757570001000,
        "type": "terminal_command",
        "source": "vscode",
        "data": { "command": "npm run dev" }
      }
    ],
    "state": { "route": "/users", "component": "UserList" },
    "environment": { "os": "Windows 11", "runtime": "Node.js" }
  }
}
```

### 6. Compare Two Capsules

`GET http://localhost:8000/api/capsules/compare/demo-dev-001/demo-dev-004`

---

## 👥 Integration Guides

### For Member 1 (VS Code Extension)
- Point your failure telemetry emitter to `POST /api/capsules/`.
- Set `"source": "development"`.
- Include active terminal output, git status (`branch`, `commit`, `changedFiles`), and active editor line/column numbers.
- You do not need to generate a capsule ID; the backend will generate a UUIDv4 and return it in the response.

### For Member 2 (Production SDK)
- Point unhandled error listeners and fetch/XHR interceptors to `POST /api/capsules/`.
- Set `"source": "production"`.
- Stream user interaction events (clicks, navigations) and network spans (`method`, `url`, `status`, `duration`).
- Ensure sensitive headers (like `Authorization`) are sanitized on the client when possible.

### For Member 4 (Developer Dashboard)
- Connect frontend clients (React/Vite/Next.js) to `GET /api/capsules/` to display capsules in a table or kanban view.
- Update lifecycle transitions via `PATCH /api/capsules/{id}` with new `status` (`"Detected"`, `"Investigating"`, `"Fix Proposed"`, `"Fixed"`, `"Verified"`).
- Render timeline steps using `/api/capsules/{id}/replay`.
- Compare regressions using `/api/capsules/compare/{capsule_a}/{capsule_b}`.
