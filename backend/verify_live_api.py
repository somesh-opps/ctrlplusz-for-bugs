import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import mongomock
from fastapi.testclient import TestClient
import database
from main import app
from seed import seed_database

def run_verification():
    print("=" * 60)
    print("RUNNING BUG REPLAY LIVE API END-TO-END VERIFICATION (CANONICAL)")
    print("=" * 60)

    # 1. Setup in-memory mock client for full verification
    client_mock = mongomock.MongoClient()
    database.set_client(client_mock)
    database.init_indexes()
    client = TestClient(app)

    # 2. Test Root
    res = client.get("/")
    assert res.status_code == 200, f"Root failed: {res.status_code}"
    print("[PASS] 1. GET / ->", res.json())

    # 3. Test Health
    res = client.get("/health")
    assert res.status_code == 200, f"Health failed: {res.status_code}"
    print("[PASS] 2. GET /health ->", res.json())

    # 4. Test Ingest Dev Capsule (VS Code Extension)
    dev_payload = {
        "id": "live-dev-001",
        "source": "development",
        "createdAt": 1757570001000,
        "sessionId": "session-dev-999",
        "error": {
            "name": "TypeError",
            "message": "Cannot read properties of undefined (reading 'split')",
            "stack": "TypeError: Cannot read properties of undefined\n  at parser.ts:15:8"
        },
        "events": [
            {
                "id": "event-1",
                "sessionId": "session-dev-999",
                "timestamp": 1757570001000,
                "type": "error",
                "data": {"output": "TypeError: Cannot read properties of undefined"}
            }
        ],
        "gitContext": {
            "repository": "github.com/org/repo",
            "branch": "main",
            "commit": "abc1234"
        },
        "environment": {
            "userAgent": "VSCode",
            "platform": "Windows",
            "appVersion": "1.0.0",
            "url": "local",
            "referrer": "",
            "screenWidth": 1920,
            "screenHeight": 1080,
            "language": "en",
            "timezone": "UTC"
        },
        "status": "detected"
    }
    res = client.post("/api/capsules/", json=dev_payload)
    assert res.status_code == 201, f"Create failed: {res.status_code} {res.text}"
    print("[PASS] 3. POST /api/capsules/ (Dev Capsule) -> ID:", res.json()["capsule"]["id"])

    # 5. Test Ingest Prod Capsule (SDK) with sensitive field redaction
    prod_payload = {
        "id": "live-prod-002",
        "source": "production",
        "createdAt": 1757570005000,
        "sessionId": "session-prod-888",
        "error": {
            "name": "PaymentException",
            "message": "Gateway rejected token",
            "stack": "PaymentException: Gateway rejected token\n  at checkout.js"
        },
        "events": [
            {
                "id": "event-2",
                "sessionId": "session-prod-888",
                "timestamp": 1757570005000,
                "type": "network",
                "data": {
                    "url": "https://api.stripe.com/v1/tokens",
                    "auth_token": "secret-live-token-12345",
                    "api_key": "sk_live_abcdef123456",
                    "password": "my_super_password"
                }
            }
        ],
        "state": {
            "route": "/checkout/pay"
        },
        "environment": {
            "userAgent": "Mozilla/5.0",
            "platform": "MacIntel",
            "appVersion": "1.2.3",
            "url": "https://example.com/checkout",
            "referrer": "https://example.com/cart",
            "screenWidth": 1440,
            "screenHeight": 900,
            "language": "en-US",
            "timezone": "America/New_York"
        },
        "status": "detected"
    }
    res = client.post("/api/capsules/", json=prod_payload)
    assert res.status_code == 201
    cap = res.json()["capsule"]
    # Check sensitive data redaction
    event_data = cap["events"][0]["data"]
    assert event_data["auth_token"] == "[REDACTED]", "auth_token not redacted!"
    assert event_data["api_key"] == "[REDACTED]", "api_key not redacted!"
    assert event_data["password"] == "[REDACTED]", "password not redacted!"
    print("[PASS] 4. POST /api/capsules/ (Prod Capsule) with Automatic Secret Redaction verified!")

    # 6. Test Listing and Filtering
    res = client.get("/api/capsules/?source=development")
    assert res.status_code == 200
    assert res.json()["count"] == 1
    print("[PASS] 5. GET /api/capsules/?source=development -> count:", res.json()["count"])

    res = client.get("/api/capsules/?status=detected")
    assert res.status_code == 200
    assert res.json()["count"] == 2
    print("[PASS] 6. GET /api/capsules/?status=detected -> count:", res.json()["count"])

    # 7. Test Get Single Capsule
    res = client.get("/api/capsules/live-dev-001")
    assert res.status_code == 200
    assert res.json()["capsule"]["id"] == "live-dev-001"
    print("[PASS] 7. GET /api/capsules/live-dev-001 -> status:", res.json()["capsule"]["status"])

    # 8. Test Update Status and AI Analysis (Dashboard & AI Engine)
    patch_data = {
        "status": "fix_proposed",
        "ai": {
            "summary": "Value is undefined before split call.",
            "rootCause": "Input string not validated prior to tokenizer.",
            "suggestedFix": "Add `if (!input) return [];` guard.",
            "confidence": 0.98
        }
    }
    res = client.patch("/api/capsules/live-dev-001", json=patch_data)
    assert res.status_code == 200
    updated = res.json()["capsule"]
    assert updated["status"] == "fix_proposed"
    assert updated["ai"]["confidence"] == 0.98
    print("[PASS] 8. PATCH /api/capsules/live-dev-001 -> new status:", updated["status"])

    # 9. Test Replay Endpoint
    res = client.post("/api/capsules/live-dev-001/replay")
    assert res.status_code == 200
    replay = res.json()
    assert replay["success"] is True
    assert len(replay["replay"]["events"]) == 1
    print("[PASS] 9. POST /api/capsules/live-dev-001/replay ->", replay["capsuleId"], "events:", len(replay["replay"]["events"]))

    # 10. Test Compare Endpoint
    res = client.get("/api/capsules/compare/live-dev-001/live-prod-002")
    assert res.status_code == 200
    comp = res.json()["comparison"]
    assert comp["sourceA"] == "development"
    assert comp["sourceB"] == "production"
    assert comp["sourceMatch"] is False
    print("[PASS] 10. GET /api/capsules/compare/live-dev-001/live-prod-002 -> sourceMatch:", comp["sourceMatch"])

    # 11. Test Delete Capsule
    res = client.delete("/api/capsules/live-dev-001")
    assert res.status_code == 200
    assert res.json()["success"] is True
    # Confirm 404 after deletion
    res_after = client.get("/api/capsules/live-dev-001")
    assert res_after.status_code == 404
    print("[PASS] 11. DELETE /api/capsules/live-dev-001 -> deleted and 404 confirmed")

    # 12. Test Seed Script
    print("Testing seed_database()...")
    seeded = seed_database()
    assert seeded is True
    collection = database.get_capsules_collection()
    seeded_count = collection.count_documents({})
    assert seeded_count >= 4
    print(f"[PASS] 12. seed.py executed successfully! Total capsules in database: {seeded_count}")

    # 13. Test OpenAPI docs endpoint
    res = client.get("/openapi.json")
    assert res.status_code == 200
    spec = res.json()
    assert spec["info"]["title"] == "BUG REPLAY Backend API"
    assert "/api/capsules/" in spec["paths"]
    print("[PASS] 13. GET /openapi.json -> API Title:", spec["info"]["title"])

    print("=" * 60)
    print("ALL 13 VERIFICATION STEPS PASSED SUCCESSFULLY!")
    print("=" * 60)

if __name__ == "__main__":
    run_verification()
