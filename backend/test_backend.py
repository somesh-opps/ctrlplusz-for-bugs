import os
# Force in-memory DB for tests before any backend modules load
os.environ["MONGODB_URI"] = "mongomock://"

import pytest
from fastapi.testclient import TestClient

from main import app
from database import reset_client
from services.sanitizer import sanitize_data
import config

# ==========================================
# FIXTURES
# ==========================================

@pytest.fixture(autouse=True)
def _setup_teardown():
    # Make sure we start with mongomock and clear client cache
    config.MONGODB_URI = "mongomock://"
    reset_client()
    yield
    config.MONGODB_URI = "mongomock://"
    reset_client()

@pytest.fixture
def client():
    return TestClient(app)

# ==========================================
# 1. API CONNECTIVITY & HEALTH
# ==========================================

def test_root_endpoint(client):
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["message"] == "BUG REPLAY Backend is running"
    assert "version" in response.json()

def test_health_check_connected(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["mongodb"] == "connected"

def test_health_check_disconnected():
    config.MONGODB_URI = "invalid://"
    reset_client()
    with TestClient(app) as test_client:
        response = test_client.get("/health")
        assert response.status_code == 503
        assert response.json()["mongodb"] == "disconnected"
    config.MONGODB_URI = "mongomock://"
    reset_client()

# ==========================================
# 2. SANITIZER TESTS
# ==========================================

def test_sanitizer_redaction():
    payload = {
        "state": {
            "password": "supersecretpassword",
            "accessToken": "ey12345",
            "user": "Alice",
            "apiKey": "sk_test_123",
            "nested": [{"private_key": "-----BEGIN PRIVATE KEY-----", "safe_val": 42}]
        },
        "safe_key": "safe_value",
    }
    sanitized = sanitize_data(payload)
    
    assert sanitized["state"]["password"] == "[REDACTED]"
    assert sanitized["state"]["accessToken"] == "[REDACTED]"
    assert sanitized["state"]["apiKey"] == "[REDACTED]"
    assert sanitized["state"]["user"] == "Alice"
    assert sanitized["state"]["nested"][0]["private_key"] == "[REDACTED]"
    assert sanitized["state"]["nested"][0]["safe_val"] == 42
    assert sanitized["safe_key"] == "safe_value"

# ==========================================
# 3. CAPSULE CRUD OPERATIONS (CANONICAL)
# ==========================================

CANONICAL_PAYLOAD = {
  "id": "bug-replay-e2e-20260911-01",
  "source": "development",
  "createdAt": 1726075200000,
  "sessionId": "test-session-001",
  "error": {
    "name": "Error",
    "message": "Test error",
    "stack": "Error: Test error"
  },
  "events": [
    {
      "id": "event-001",
      "sessionId": "test-session-001",
      "timestamp": 1726075199000,
      "type": "error",
      "data": {
        "message": "Test error"
      }
    }
  ],
  "state": {
    "route": "/checkout",
    "user": "test-user"
  },
  "network": [
    {
      "method": "GET",
      "url": "https://example.com/api/test",
      "status": 200,
      "duration": 42,
      "timestamp": 1726075198000,
      "sessionId": "test-session-001"
    }
  ],
  "environment": {
    "userAgent": "test-agent",
    "platform": "test-platform",
    "appVersion": "1.0.0",
    "url": "http://localhost:3000/checkout",
    "referrer": "",
    "screenWidth": 1280,
    "screenHeight": 720,
    "language": "en-US",
    "timezone": "Asia/Kolkata"
  },
  "status": "detected"
}

def test_create_capsule_client_id(client):
    payload = {"createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, 
        "id": "custom-cap-001",
        "source": "development",
        "error": {
            "name": "ReferenceError",
            "message": "window is not defined",
            "file": "server.ts",
            "line": 10,
        },
        "events": [
            {
                "type": "terminal_error",
                "source": "vscode",
                "data": {"output": "ReferenceError: window is not defined"},
            }
        ],
        "state": {
            "route": "/api/test",
        },
    }
    response = client.post("/api/capsules/", json=payload)
    assert response.status_code == 201
    res = response.json()
    assert res["success"] is True
    assert res["capsule"]["id"] == "bug-replay-e2e-20260911-01"
    assert res["capsule"]["status"] == "detected"
    assert res["capsule"]["error"]["message"] == "Test error"
    assert "_id" not in res["capsule"]
    # Verify canonical keys
    assert "createdAt" in res["capsule"]
    assert "timestamp" not in res["capsule"]

def test_create_capsule_auto_id_and_redaction(client):
    payload = {"createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, 
        "source": "production",
        "error": {
            "name": "AuthError",
            "message": "Unauthorized access",
        },
        "events": [],
        "environment": {
            "envVars": {
                "DATABASE_URL": "postgres://...",
                "API_SECRET_KEY": "very_secret_key",
            }
        },
    }
    response = client.post("/api/capsules/", json=payload)
    assert response.status_code == 201
    res = response.json()
    assert res["success"] is True
    cap = res["capsule"]
    assert cap["id"] is not None and len(cap["id"]) > 10
    assert cap["createdAt"] > 0
    # Check that the secret was sanitized
    assert cap["state"]["password"] == "[REDACTED]"

def test_create_capsule_duplicate_id(client):
    payload = {"createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, 
        "id": "dup-cap-001",
        "source": "development",
        "error": {"message": "Test error"},
    }
    res1 = client.post("/api/capsules/", json=payload)
    assert res1.status_code == 201

    res2 = client.post("/api/capsules", json=payload)
    assert res2.status_code == 409
    assert "already exists" in res2.json()["detail"]

def test_get_capsule_by_id(client):
    payload = {"createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, 
        "id": "fetch-me-001",
        "source": "development",
        "error": {"message": "Find this capsule"},
    }
    client.post("/api/capsules/", json=payload)

    # Found
    response = client.get("/api/capsules/fetch-me-001")
    assert response.status_code == 200
    assert response.json()["capsule"]["id"] == "fetch-me-001"

    # Not found
    notFound = client.get("/api/capsules/non-existent-id")
    assert notFound.status_code == 404

def test_list_and_filter_capsules(client):
    client.post("/api/capsules/", json={"createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "id": "c-dev-1", "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "source": "development", "status": "Detected", "error": {"message": "e1"}})
    client.post("/api/capsules/", json={"createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "id": "c-dev-2", "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "source": "development", "status": "Fixed", "error": {"message": "e2"}})
    client.post("/api/capsules/", json={"createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "id": "c-prod-1", "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "source": "production", "status": "Detected", "error": {"message": "e3"}})

    # List all
    res_all = client.get("/api/capsules")
    assert res_all.status_code == 200
    assert res_all.json()["count"] == 3

    # Filter source=development
    res_dev = client.get("/api/capsules?source=development")
    assert res_dev.status_code == 200
    assert res_dev.json()["count"] == 2

    # Filter status=detected
    res_det = client.get("/api/capsules?status=detected")
    assert res_det.status_code == 200
    assert res_det.json()["count"] == 2

    # Filter source=development AND status=fixed
    res_dev_fixed = client.get("/api/capsules?source=development&status=fixed")
    assert res_dev_fixed.status_code == 200
    assert res_dev_fixed.json()["count"] == 1
    assert res_dev_fixed.json()["capsules"][0]["id"] == "c-dev-2"

def test_update_capsule(client):
    client.post("/api/capsules/", json={
        "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "id": "update-me-001",
        "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "source": "development",
        "status": "Detected",
        "error": {"message": "Original error"},
    })

    patch_payload = {"createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, 
        "status": "Investigating",
        "aiAnalysis": {
            "summary": "Root cause identified.",
            "rootCause": "Null pointer in auth handler.",
            "suggestedFix": "Check if user object exists before property access.",
            "confidence": 0.94,
        }
    }
    patch_res = client.patch("/api/capsules/update-me-001", json=patch_payload)
    assert patch_res.status_code == 200
    cap = patch_res.json()["capsule"]
    assert cap["status"] == "investigating"
    assert cap["ai"]["summary"] == "Root cause identified."
    assert cap["ai"]["confidence"] == 0.94
    assert "aiAnalysis" not in cap

    # Non-existent ID
    err_res = client.patch("/api/capsules/missing-id", json={"status": "fixed"})
    assert err_res.status_code == 404

def test_delete_capsule(client):
    client.post("/api/capsules/", json={"createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "id": "delete-me", "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "source": "development", "error": {"message": "e"}})
    del_res = client.delete("/api/capsules/delete-me")
    assert del_res.status_code == 200
    assert del_res.json()["success"] is True

    # Check that it's gone
    get_res = client.get("/api/capsules/delete-me")
    assert get_res.status_code == 404

    # Second delete returns 404
    del_res2 = client.delete("/api/capsules/delete-me")
    assert del_res2.status_code == 404

# ==========================================
# 4. REPLAY & COMPARE ENDPOINTS
# ==========================================

def test_replay_endpoint(client):
    import database
    try:
        database.get_subscriptions_collection().insert_one({
            "id": "sub-x",
            "workspaceId": "workspace-test-user-id",
            "planId": "pro",
            "status": "active",
            "expiresAt": 9999999999999
        })
    except:
        pass
    client.post("/api/capsules/", json={
        "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "id": "replay-cap-001",
        "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "source": "production",
        "error": {"message": "UI crash"},
        "events": [
            {"timestamp": 1000, "type": "click", "source": "sdk", "data": {"btn": "submit"}},
            {"timestamp": 2000, "type": "exception", "source": "sdk", "data": {"err": "boom"}},
        ],
        "state": {"route": "/checkout"},
        "environment": {"browser": "Chrome"},
    })

    res = client.post("/api/capsules/replay-cap-001/replay")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["capsuleId"] == "replay-cap-001"
    assert len(data["replay"]["events"]) == 1
    assert data["replay"]["state"]["route"] == "/checkout"

def test_compare_endpoint(client):
    import database
    try:
        database.get_subscriptions_collection().insert_one({
            "id": "sub-x",
            "workspaceId": "workspace-test-user-id",
            "planId": "pro",
            "status": "active",
            "expiresAt": 9999999999999
        })
    except:
        pass
    client.post("/api/capsules/", json={
        "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "id": "comp-1",
        "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "source": "development",
        "timestamp": 10000,
        "error": {"name": "TypeError", "message": "undefined reading x"},
        "events": [{"type": "e1", "source": "vscode"}],
        "status": "Detected",
    })
    client.post("/api/capsules/", json={
        "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "id": "comp-2",
        "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, "source": "production",
        "timestamp": 25000,
        "error": {"name": "TypeError", "message": "undefined reading x"},
        "events": [{"type": "e1", "source": "sdk"}, {"type": "e2", "source": "sdk"}],
        "status": "Fixed",
    })

    res = client.get("/api/capsules/compare/comp-1/comp-2")
    assert res.status_code == 200
    comp = res.json()["comparison"]
    assert comp["capsuleAId"] == "comp-1"
    assert comp["capsuleBId"] == "comp-2"
    assert comp["sourceMatch"] is False
    assert comp["errorMatch"] is True
    assert comp["timestampDiffMs"] == 15000
    assert comp["eventCountA"] == 1
    assert comp["eventCountB"] == 2

# ==========================================
# 5. SEED SCRIPT
# ==========================================

def test_seed_database():
    from seed import seed_database
    import database
    success = seed_database()
    assert success is True
    collection = database.get_capsules_collection()
    count = collection.count_documents({})
    assert count == 4
    # Test idempotency (run again without creating duplicates)
    seed_database()
    assert collection.count_documents({}) == 4

# ==========================================
# 6. E2E VALIDATION
# ==========================================

def test_e2e_true_canonical(client):
    payload = dict(CANONICAL_PAYLOAD)
    
    # 1. CREATE
    res_create = client.post("/api/capsules", json=payload)
    assert res_create.status_code == 201
    cap = res_create.json()["capsule"]
    assert cap["id"] == "bug-replay-e2e-20260911-01"
    assert "createdAt" in cap
    assert "timestamp" not in cap
    
    # 2. STORE
    import database
    collection = database.get_capsules_collection()
    db_doc = collection.find_one({"id": cap["id"]})
    assert db_doc is not None
    assert "createdAt" in db_doc
    assert "timestamp" not in db_doc
    assert "ai" in db_doc
    assert "aiAnalysis" not in db_doc
    
    # 3. GET
    res_get = client.get(f"/api/capsules/{cap['id']}")
    assert res_get.status_code == 200
    get_cap = res_get.json()["capsule"]
    assert get_cap["id"] == "bug-replay-e2e-20260911-01"
    assert "createdAt" in get_cap
    assert "timestamp" not in get_cap
    assert "ai" in get_cap
    assert "aiAnalysis" not in get_cap
    
    # 4. REPLAY
    res_replay = client.post(f"/api/capsules/{cap['id']}/replay")
    assert res_replay.status_code == 200
    replay = res_replay.json()["replay"]
    assert len(replay["events"]) == 1
    assert replay["state"]["route"] == "/checkout"
    assert replay["environment"]["userAgent"] == "test-agent"

# ==========================================
# 7. EXPLICIT CANONICAL ASSERTIONS
# ==========================================

def test_canonical_contract_edge_cases(client):
    # Missing id is auto-generated
    p = dict(CANONICAL_PAYLOAD)
    del p["id"]
    res1 = client.post("/api/capsules", json=p)
    assert res1.status_code == 201
    assert "id" in res1.json()["capsule"]
    
    # Missing createdAt is auto-generated
    del p["createdAt"]
    res2 = client.post("/api/capsules", json=p)
    assert res2.status_code == 201
    assert "createdAt" in res2.json()["capsule"]
    
    # old status "Detected" is rejected
    p["status"] = "Detected"
    res3 = client.post("/api/capsules", json=p)
    assert res3.status_code == 422
    
    p["status"] = "detected"
    
    # state can be null
    p["state"] = None
    res4 = client.post("/api/capsules", json=p)
    assert res4.status_code == 201
    assert res4.json()["capsule"]["state"] is None
    
    # network status can be null
    p["network"] = [{"method": "GET", "url": "https://example.com/api/test", "status": None, "duration": 42, "timestamp": 1726075198000, "sessionId": "test-session-001"}]
    res5 = client.post("/api/capsules", json=p)
    assert res5.status_code == 201
    assert res5.json()["capsule"]["network"][0]["status"] is None
    
    # codeContext/gitContext/ai accept arbitrary JSON
    p["codeContext"] = {"file": "app.js", "line": 42}
    p["gitContext"] = {"commit": "12345"}
    p["ai"] = {"summary": "test"}
    res6 = client.post("/api/capsules", json=p)
    assert res6.status_code == 201
    cap = res6.json()["capsule"]
    assert cap["codeContext"]["file"] == "app.js"
    assert cap["gitContext"]["commit"] == "12345"
    assert cap["ai"]["summary"] == "test"
    
    # events require id and sessionId
    p["events"] = [{"timestamp": 1726075199000, "type": "error", "data": {}}]
    res7 = client.post("/api/capsules", json=p)
    assert res7.status_code == 422


def test_api_key_auth(client):
    import config
    # Temporarily set API_KEY
    old_key = config.API_KEY
    try:
        config.API_KEY = "test-secret-key"
        
        # Missing API key -> 401
        res_missing = client.get("/api/capsules")
        assert res_missing.status_code == 401
        
        # Invalid API key -> 401
        res_invalid = client.get("/api/capsules", headers={"x-api-key": "wrong-key"})
        assert res_invalid.status_code == 401
        
        # Valid API key -> 200
        res_valid = client.get("/api/capsules", headers={"x-api-key": "test-secret-key"})
        assert res_valid.status_code == 200
    finally:
        config.API_KEY = old_key
