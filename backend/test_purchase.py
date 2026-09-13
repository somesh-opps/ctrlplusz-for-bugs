from fastapi.testclient import TestClient
from main import app
import mongomock
import database
import pytest

mock_client = mongomock.MongoClient()
database.set_client(mock_client)
from auth import verify_supabase_token
app.dependency_overrides[verify_supabase_token] = lambda: "test-user-id"

client = TestClient(app)
res = client.post("/api/credits/purchase", data='{"pack": "starter"}')
print(res.status_code)
print(res.json())
