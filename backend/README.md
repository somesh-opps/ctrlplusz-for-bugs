# BUG REPLAY — Backend Service

> AI-Powered Failure Intelligence Platform  
> **DETECT → UNDERSTAND → REPLAY → FIX → VERIFY**

BUG REPLAY acts as the central Event Pipeline and Bug Capsule storage service. It ingests failure signals from two distinct sources:
1. **Development**: VS Code Extension (terminal errors, compiler warnings, stack traces, Git context, file modifications).
2. **Production**: Client SDK (application exceptions, user action timelines, network requests/responses, environment details).

The backend validates, sanitizes, and persists these signals as canonical **Bug Capsules** in MongoDB Atlas, making them immediately available for deterministic replay, AI root-cause analysis, and the developer dashboard.

---

## API Contract

### Authentication & CORS
- **Authentication**: All endpoints require an `x-api-key` header if the `API_KEY` environment variable is set. Missing or invalid keys return HTTP `401 Unauthorized`.
- **CORS**: Development origins (e.g., `http://localhost:3000`) are allowed based on the `CORS_ORIGINS` environment variable. Production endpoints should configure this carefully.

### Bug Capsule JSON Contract
The canonical JSON BugCapsule matches `packages/shared`:
- **ID Behavior**: If the client provides an `id`, it is preserved. If missing, a UUIDv4 is generated. Duplicate IDs return HTTP `409 Conflict`.
- **Storage Behavior**: Documents are stored in MongoDB. `createdAt` is indexed. Sensitive secrets in events are automatically redacted before storage.
- **Source Values**: `development` or `production`.
- **Status Values**: `detected`, `investigating`, `fix_proposed`, `fixed`, `verified`.

---

### Endpoints

#### 1. Ingest Capsule (VS Code Extension / SDK)
**`POST /api/capsules`** (No trailing slash)

*Request Body*: Canonical BugCapsule (e.g., `id`, `source`, `createdAt`, `events`, `error`, `environment`, `state`, `status`)
*Response Body*:
```json
{
  "success": true,
  "capsule": { /* Complete Stored BugCapsule */ }
}
```
*Important Errors*:
- `401 Unauthorized`: Invalid/missing API key
- `409 Conflict`: Duplicate capsule ID
- `422 Unprocessable Entity`: Malformed JSON or invalid enums

#### 2. List Capsules
**`GET /api/capsules`** (No trailing slash)
Filters: `?source=development` or `?status=detected`
*Response Body*:
```json
{
  "success": true,
  "count": 1,
  "capsules": [ { /* BugCapsule */ } ]
}
```

#### 3. Get Capsule Details
**`GET /api/capsules/{id}`**
*Response Body*: Same as POST.
*Important Errors*:
- `404 Not Found`: Capsule not found

#### 4. Update Capsule
**`PATCH /api/capsules/{id}`**
*Request Body*: Updateable fields (`status`, `aiAnalysis`)
*Response Body*: Updated BugCapsule

#### 5. Delete Capsule
**`DELETE /api/capsules/{id}`**

#### 6. Replay Data
**`POST /api/capsules/{id}/replay`**
*Replay Behavior*: Extracts and returns structured `events`, `state`, and `environment` specifically tailored for frontend reconstruction. (Does not execute browser replay on the backend).
*Response Body*:
```json
{
  "success": true,
  "capsuleId": "uuid",
  "replay": {
    "events": [],
    "state": {},
    "environment": {}
  }
}
```

#### 7. Compare Two Capsules
**`GET /api/capsules/compare/{capsule_a}/{capsule_b}`**
