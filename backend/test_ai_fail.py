from fastapi.testclient import TestClient
from main import app
import mongomock
import database
from models import CreditTransactionType
from services.billing_service import add_credits
from auth import verify_supabase_token

app.dependency_overrides[verify_supabase_token] = lambda: "test-user-123"
mock_client = mongomock.MongoClient()
database.set_client(mock_client)
add_credits("test-user-123", 50, "ref1", "desc", CreditTransactionType.ADMIN_GRANT)
database.get_capsules_collection().insert_one({"id": "capsule-1", "workspaceId": "test-user-123"})
client = TestClient(app)
res = client.post("/api/capsules/capsule-1/analyze")
print(res.json())
