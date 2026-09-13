from fastapi.testclient import TestClient
from main import app
import mongomock
import database
import pytest

@pytest.fixture(autouse=True)
def setup_mock_db():
    mock_client = mongomock.MongoClient()
    database.set_client(mock_client)
    # mock token verification
    from auth import verify_supabase_token
    app.dependency_overrides[verify_supabase_token] = lambda: "test-user-id"
    yield mock_client

@pytest.fixture
def client():
    return TestClient(app)

def test_get_packs(client):
    res = client.get("/api/credits/packs")
    assert res.status_code == 200
    assert "packs" in res.json()

def test_get_balance_initial(client):
    res = client.get("/api/credits/balance")
    assert res.status_code == 200
    assert res.json()["credits"] == 0

def test_get_transactions_initial(client):
    res = client.get("/api/credits/transactions")
    assert res.status_code == 200
    assert res.json()["transactions"] == []
