import pytest
from fastapi.testclient import TestClient
from main import app
from auth import verify_supabase_token

def mock_verify_supabase_token():
    return "test-user-id"

app.dependency_overrides[verify_supabase_token] = mock_verify_supabase_token

@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c
