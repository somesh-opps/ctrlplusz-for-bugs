import pytest
from fastapi.testclient import TestClient
from main import app
import database
from models import ApplicationEnvironment, ApplicationStatus

client = TestClient(app)

def setup_module(module):
    database.init_indexes()
    database.get_database()["applications"].delete_many({})
    database.get_database()["capsules"].delete_many({})
    database.get_database()["subscriptions"].delete_many({})
    database.get_database()["workspaces"].delete_many({})

def teardown_module(module):
    database.get_database()["applications"].delete_many({})
    database.get_database()["capsules"].delete_many({})
    database.get_database()["subscriptions"].delete_many({})
    database.get_database()["workspaces"].delete_many({})

@pytest.fixture(autouse=True)
def clean_db():
    database.get_database()["applications"].delete_many({})
    database.get_database()["capsules"].delete_many({})
    database.get_database()["subscriptions"].delete_many({})
    database.get_database()["workspaces"].delete_many({})
    yield

def mock_auth(workspace_id="test-workspace"):
    from routes.billing import get_current_workspace_id
    app.dependency_overrides[get_current_workspace_id] = lambda: workspace_id

def unmock_auth():
    app.dependency_overrides.clear()

def test_create_application():
    mock_auth("ws-1")
    
    # Needs a pro subscription to bypass the limit if we want to create multiple
    database.get_database()["subscriptions"].insert_one({
        "workspaceId": "ws-1",
        "planId": "pro",
        "status": "active"
    })
    
    resp = client.post("/api/applications/", json={
        "name": "ByteCart Test",
        "url": "http://localhost:5173",
        "environment": "development",
        "description": "A demo store"
    })
    
    assert resp.status_code == 200
    data = resp.json()["application"]
    assert data["name"] == "ByteCart Test"
    assert data["workspaceId"] == "ws-1"
    assert data["apiKey"].startswith("brk_")
    
def test_list_own_applications():
    mock_auth("ws-2")
    database.get_database()["subscriptions"].insert_one({
        "workspaceId": "ws-2",
        "planId": "pro",
        "status": "active"
    })
    
    client.post("/api/applications/", json={"name": "App 1", "url": "http://localhost", "environment": "development"})
    client.post("/api/applications/", json={"name": "App 2", "url": "http://localhost", "environment": "production"})
    
    mock_auth("ws-3")
    client.post("/api/applications/", json={"name": "App 3", "url": "http://localhost", "environment": "development"})
    
    mock_auth("ws-2")
    resp = client.get("/api/applications/")
    assert resp.status_code == 200
    assert resp.json()["count"] == 2
    
def test_get_own_application():
    mock_auth("ws-1")
    database.get_database()["subscriptions"].insert_one({
        "workspaceId": "ws-1",
        "planId": "pro",
        "status": "active"
    })
    resp = client.post("/api/applications/", json={"name": "App 1", "url": "http://localhost", "environment": "development"})
    app_id = resp.json()["application"]["id"]
    
    resp_get = client.get(f"/api/applications/{app_id}")
    assert resp_get.status_code == 200
    assert resp_get.json()["application"]["name"] == "App 1"
    
def test_update_own_application():
    mock_auth("ws-1")
    database.get_database()["subscriptions"].insert_one({
        "workspaceId": "ws-1",
        "planId": "pro",
        "status": "active"
    })
    resp = client.post("/api/applications/", json={"name": "App 1", "url": "http://localhost", "environment": "development"})
    app_id = resp.json()["application"]["id"]
    
    resp_patch = client.patch(f"/api/applications/{app_id}", json={"name": "Updated App"})
    assert resp_patch.status_code == 200
    assert resp_patch.json()["application"]["name"] == "Updated App"

def test_delete_own_application():
    mock_auth("ws-1")
    database.get_database()["subscriptions"].insert_one({
        "workspaceId": "ws-1",
        "planId": "pro",
        "status": "active"
    })
    resp = client.post("/api/applications/", json={"name": "App 1", "url": "http://localhost", "environment": "development"})
    app_id = resp.json()["application"]["id"]
    
    resp_del = client.delete(f"/api/applications/{app_id}")
    assert resp_del.status_code == 200
    
    resp_get = client.get(f"/api/applications/{app_id}")
    assert resp_get.status_code == 404

def test_another_workspace_cannot_access_modify_delete():
    mock_auth("ws-1")
    database.get_database()["subscriptions"].insert_one({
        "workspaceId": "ws-1",
        "planId": "pro",
        "status": "active"
    })
    resp = client.post("/api/applications/", json={"name": "App 1", "url": "http://localhost", "environment": "development"})
    app_id = resp.json()["application"]["id"]
    
    mock_auth("ws-2")
    assert client.get(f"/api/applications/{app_id}").status_code == 404
    assert client.patch(f"/api/applications/{app_id}", json={"name": "Hacked"}).status_code == 404
    assert client.delete(f"/api/applications/{app_id}").status_code == 404
    
    mock_auth("ws-1")
    assert client.get(f"/api/applications/{app_id}").status_code == 200
    
def test_invalid_api_key_rejected():
    mock_auth("ws-1")
    database.get_database()["subscriptions"].insert_one({
        "workspaceId": "ws-1",
        "planId": "pro",
        "status": "active"
    })
    
    # Try to POST a capsule with bad key
    capsule_data = {
        "id": "111",
        "sessionId": "111",
        "source": "production",
        "createdAt": 123456789,
        "status": "detected",
        "error": {"name": "Err", "message": "msg"},
        "environment": {"userAgent": "ua", "platform": "web", "appVersion": "1", "url": "url", "referrer": "r", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "utc"}
    }
    
    unmock_auth()
    resp = client.post("/api/capsules/", headers={"X-API-Key": "brk_fake"}, json=capsule_data)
    assert resp.status_code == 401

def test_valid_api_key_resolves_correct_application():
    mock_auth("ws-app-1")
    database.get_database()["subscriptions"].insert_one({
        "workspaceId": "ws-app-1",
        "planId": "pro",
        "status": "active"
    })
    resp = client.post("/api/applications/", json={"name": "App 1", "url": "http://localhost", "environment": "development"})
    api_key = resp.json()["application"]["apiKey"]
    app_id = resp.json()["application"]["id"]
    
    unmock_auth()
    
    capsule_data = {
        "id": "capsule-1",
        "sessionId": "111",
        "source": "production",
        "createdAt": 123456789,
        "error": {"name": "Err", "message": "msg"},
        "environment": {"userAgent": "ua", "platform": "web", "appVersion": "1", "url": "url", "referrer": "r", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "utc"}
    }
    resp_capsule = client.post("/api/capsules/", headers={"X-API-Key": api_key}, json=capsule_data)
    assert resp_capsule.status_code == 201
    assert resp_capsule.json()["capsule"]["workspaceId"] == "ws-app-1"
    assert resp_capsule.json()["capsule"]["applicationId"] == app_id
    
def test_capsule_cannot_cross_workspaces():
    mock_auth("ws-1")
    database.get_database()["subscriptions"].insert_one({
        "workspaceId": "ws-1",
        "planId": "pro",
        "status": "active"
    })
    resp = client.post("/api/applications/", json={"name": "App 1", "url": "http://localhost", "environment": "development"})
    api_key = resp.json()["application"]["apiKey"]
    app_id = resp.json()["application"]["id"]
    
    unmock_auth()
    capsule_data = {
        "id": "capsule-2",
        "sessionId": "111",
        "source": "production",
        "createdAt": 123456789,
        "error": {"name": "Err", "message": "msg"},
        "environment": {"userAgent": "ua", "platform": "web", "appVersion": "1", "url": "url", "referrer": "r", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "utc"}
    }
    client.post("/api/capsules/", headers={"X-API-Key": api_key}, json=capsule_data)
    
    mock_auth("ws-2")
    resp_get = client.get(f"/api/capsules/capsule-2")
    assert resp_get.status_code == 404
    
def test_deleted_api_key_rejected():
    mock_auth("ws-1")
    database.get_database()["subscriptions"].insert_one({
        "workspaceId": "ws-1",
        "planId": "pro",
        "status": "active"
    })
    resp = client.post("/api/applications/", json={"name": "App 1", "url": "http://localhost", "environment": "development"})
    api_key = resp.json()["application"]["apiKey"]
    app_id = resp.json()["application"]["id"]
    
    client.delete(f"/api/applications/{app_id}")
    
    unmock_auth()
    capsule_data = {
        "id": "capsule-3",
        "sessionId": "111",
        "source": "production",
        "createdAt": 123456789,
        "error": {"name": "Err", "message": "msg"},
        "environment": {"userAgent": "ua", "platform": "web", "appVersion": "1", "url": "url", "referrer": "r", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "utc"}
    }
    resp = client.post("/api/capsules/", headers={"X-API-Key": api_key}, json=capsule_data)
    assert resp.status_code == 401
    
def test_application_limits():
    mock_auth("ws-free")
    
    resp = client.post("/api/applications/", json={"name": "App 1", "url": "http://localhost", "environment": "development"})
    assert resp.status_code == 200
    
    resp2 = client.post("/api/applications/", json={"name": "App 2", "url": "http://localhost", "environment": "production"})
    assert resp2.status_code == 403
    assert "Free plan is limited to 1 application" in resp2.json()["detail"]
