from fastapi.testclient import TestClient
from main import app
import mongomock
import database
import pytest

@pytest.fixture(autouse=True)
def setup_mock_db():
    mock_client = mongomock.MongoClient()
    database.set_client(mock_client)
    yield mock_client

@pytest.fixture
def client():
    return TestClient(app)

def test_capsule_workspace_isolation(client):
    # Insert two capsules directly into the mock DB belonging to different workspaces
    col = database.get_capsules_collection()
    
    col.insert_one({
        "id": "cap-user-1",
        "workspaceId": "workspace-test-user-id", # Matches the mock_verify_supabase_token user
        "createdAt": 1000,
        "sessionId": "s",
        "source": "development",
        "status": "detected",
        "error": {"name": "Test", "message": "msg"},
        "events": [],
        "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}
    })
    
    col.insert_one({
        "id": "cap-user-2",
        "workspaceId": "workspace-other-user",
        "createdAt": 2000,
        "sessionId": "s",
        "source": "development",
        "status": "detected",
        "error": {"name": "Test2", "message": "msg2"},
        "events": [],
        "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}
    })

    # When the client calls GET /api/capsules, it should be authenticated as test-user-id
    # so it should only see cap-user-1
    res = client.get("/api/capsules")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["count"] == 1
    assert len(data["capsules"]) == 1
    assert data["capsules"][0]["id"] == "cap-user-1"
