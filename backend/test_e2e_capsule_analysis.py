import os
import pytest
from fastapi.testclient import TestClient
from main import app
from database import get_database, get_capsules_collection
from models import CreditWallet

client = TestClient(app)

def test_e2e_real_bug_capsule_analysis(monkeypatch):
    """
    End-to-End Test:
    Real Bug Capsule from examples/demo-bug.js
    -> BugAnalyzer
    -> OllamaProvider (qwen3:8b)
    -> Structured AI Analysis
    """
    monkeypatch.setenv("AI_PROVIDER", "ollama")
    monkeypatch.setenv("OLLAMA_MODEL", "qwen3:8b")
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://localhost:11434")
    monkeypatch.delenv("CTRLPLUSZ_AI_MOCK", raising=False)
    monkeypatch.delenv("CTRLZ_AI_MOCK", raising=False)

    db = get_database()
    capsules_col = get_capsules_collection()
    wallets_col = db["credit_wallets"]

    user_id = "test-user-id"
    wallets_col.update_one(
        {"userId": user_id},
        {"$set": {"userId": user_id, "balance": 50}},
        upsert=True
    )

    # Real Bug Capsule representing the crash from examples/demo-bug.js
    capsule_id = "demo-bug-calculate-total-001"
    capsule_doc = {
        "id": capsule_id,
        "source": "development",
        "createdAt": 1700000000000,
        "sessionId": "demo-session-777",
        "error": {
            "name": "TypeError",
            "message": "Cannot read properties of undefined (reading 'cart')",
            "file": "examples/demo-bug.js",
            "line": 7,
            "column": 16,
            "stack": (
                "TypeError: Cannot read properties of undefined (reading 'cart')\n"
                "    at calculateTotal (/Users/munshijarjisalam/Documents/Projects/ctrl/ctrlplusz-for-bugs/examples/demo-bug.js:7:16)\n"
                "    at Object.<anonymous> (/Users/munshijarjisalam/Documents/Projects/ctrl/ctrlplusz-for-bugs/examples/demo-bug.js:12:13)"
            )
        },
        "terminal": {
            "command": "node examples/demo-bug.js",
            "output": "TypeError: Cannot read properties of undefined (reading 'cart')",
            "exitCode": 1
        },
        "sourceContext": [
            {
                "file": "examples/demo-bug.js",
                "line": 7,
                "column": 16,
                "code": (
                    "6: function calculateTotal(user) {\n"
                    "7:     return user.cart.total;\n"
                    "8: }\n"
                    "9: \n"
                    "10: const user = undefined;\n"
                    "11: \n"
                    "12: console.log(calculateTotal(user));"
                )
            }
        ],
        "git": {
            "branch": "main",
            "commit": "c7a8b9f",
            "changedFiles": ["examples/demo-bug.js"]
        },
        "environment": {
            "platform": "darwin",
            "arch": "arm64",
            "nodeVersion": "v22.0.0"
        },
        "status": "detected"
    }

    capsules_col.replace_one({"id": capsule_id}, capsule_doc, upsert=True)

    # Call /api/capsules/{capsule_id}/analyze
    response = client.post(
        f"/api/capsules/{capsule_id}/analyze",
        headers={"Authorization": f"Bearer {user_id}"}
    )

    print("\n[E2E TEST] Status Code:", response.status_code)
    assert response.status_code == 200, f"Analysis failed: {response.text}"

    data = response.json()
    print("[E2E TEST] Root Cause: ", data.get("rootCause"))
    print("[E2E TEST] Explanation:", data.get("explanation"))
    print("[E2E TEST] Suggested Fix:", data.get("suggestedFix"))
    print("[E2E TEST] Confidence: ", data.get("confidence"))
    print("[E2E TEST] Code Change: ", data.get("codeChange"))

    assert "rootCause" in data and len(data["rootCause"]) > 0
    assert "explanation" in data and len(data["explanation"]) > 0
    assert "suggestedFix" in data and len(data["suggestedFix"]) > 0
    assert data["confidence"] in ["high", "medium", "low"]

    # Verify that database was updated with the AI analysis
    updated_doc = capsules_col.find_one({"id": capsule_id})
    assert updated_doc is not None
    assert "aiAnalysis" in updated_doc
    assert updated_doc["aiAnalysis"]["rootCause"] == data["rootCause"]
