import pytest
from fastapi.testclient import TestClient
import mongomock

import database
from main import app
from models import CapsuleStatus, SourceType
from seed import seed_database
from services.sanitizer import sanitize_data


@pytest.fixture(autouse=True)
def setup_mock_db():
    """Sets up an in-memory mongomock database for isolated testing."""
    mock_client = mongomock.MongoClient()
    database.set_client(mock_client)
    database.init_indexes()
    yield mock_client


@pytest.fixture
def client():
    return TestClient(app)


# ==========================================
# 1. ROOT & HEALTH CHECKS
# ==========================================

def test_root_endpoint(client):
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["message"] == "BUG REPLAY Backend is running"
    assert "version" in data


def test_health_check_connected(client, monkeypatch):
    monkeypatch.setattr(database, "check_connection", lambda: True)
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy", "mongodb": "connected"}


def test_health_check_disconnected(client, monkeypatch):
    monkeypatch.setattr(database, "check_connection", lambda: False)
    response = client.get("/health")
    assert response.status_code == 503
    assert response.json() == {"status": "unhealthy", "mongodb": "disconnected"}


# ==========================================
# 2. PRIVACY & SANITIZATION TESTS
# ==========================================

def test_sanitizer_redaction():
    raw_data = {
        "user_id": "u-123",
        "password": "super-secret-password",
        "api_key": "sk-proj-999999",
        "session": {
            "auth_token": "jwt.abc.xyz",
            "refresh_token": "ref.123",
            "cookie": "session_id=123",
            "nested": [
                {"private_key": "-----BEGIN PRIVATE KEY-----", "safe_val": 42}
            ],
        },
        "safe_key": "safe_value",
    }
    sanitized = sanitize_data(raw_data)

    assert sanitized["password"] == "[REDACTED]"
    assert sanitized["api_key"] == "[REDACTED]"
    assert sanitized["session"]["auth_token"] == "[REDACTED]"
    assert sanitized["session"]["refresh_token"] == "[REDACTED]"
    assert sanitized["session"]["cookie"] == "[REDACTED]"
    assert sanitized["session"]["nested"][0]["private_key"] == "[REDACTED]"
    assert sanitized["session"]["nested"][0]["safe_val"] == 42
    assert sanitized["safe_key"] == "safe_value"


# ==========================================
# 3. CAPSULE CRUD OPERATIONS
# ==========================================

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
    assert res["capsule"]["id"] == "custom-cap-001"
    assert res["capsule"]["status"] == "Detected"
    assert res["capsule"]["error"]["message"] == "window is not defined"
    assert "_id" not in res["capsule"]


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
    assert cap["timestamp"] > 0
    # Check that the secret was sanitized
    assert cap["environment"]["envVars"]["API_SECRET_KEY"] == "[REDACTED]"


def test_create_capsule_duplicate_id(client):
    payload = {"createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, 
        "id": "dup-cap-001",
        "source": "development",
        "error": {"message": "Test error"},
    }
    res1 = client.post("/api/capsules/", json=payload)
    assert res1.status_code == 201

    res2 = client.post("/api/capsules/", json=payload)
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
    res_all = client.get("/api/capsules/")
    assert res_all.status_code == 200
    assert res_all.json()["count"] == 3

    # Filter source=development
    res_dev = client.get("/api/capsules/?source=development")
    assert res_dev.status_code == 200
    assert res_dev.json()["count"] == 2

    # Filter status=Detected
    res_det = client.get("/api/capsules/?status=Detected")
    assert res_det.status_code == 200
    assert res_det.json()["count"] == 2

    # Filter source=development AND status=Fixed
    res_dev_fixed = client.get("/api/capsules/?source=development&status=Fixed")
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
    assert cap["status"] == "Investigating"
    assert cap["aiAnalysis"]["summary"] == "Root cause identified."
    assert cap["aiAnalysis"]["confidence"] == 0.94

    # Non-existent ID
    err_res = client.patch("/api/capsules/missing-id", json={"status": "Fixed"})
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
    assert len(data["replay"]["events"]) == 2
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
    success = seed_database()
    assert success is True
    collection = database.get_capsules_collection()
    count = collection.count_documents({})
    assert count == 4
    # Test idempotency (run again without creating duplicates)
    seed_database()
    assert collection.count_documents({}) == 4
