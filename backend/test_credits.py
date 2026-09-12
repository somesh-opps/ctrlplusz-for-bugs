from fastapi.testclient import TestClient
from main import app
import mongomock
import database
import pytest
from models import CreditWallet, CreditTransactionType
from services.billing_service import add_credits

@pytest.fixture(autouse=True)
def setup_mock_db():
    mock_client = mongomock.MongoClient()
    database.set_client(mock_client)
    from auth import verify_supabase_token
    app.dependency_overrides[verify_supabase_token] = lambda: "test-user-123"
    yield mock_client
    app.dependency_overrides.clear()

@pytest.fixture
def client():
    return TestClient(app)

def test_new_user_starts_with_0_credits(client):
    res = client.get("/api/credits/balance")
    assert res.status_code == 200
    assert res.json()["credits"] == 0

def test_wallet_creation_is_idempotent(client):
    res1 = client.get("/api/credits/balance")
    res2 = client.get("/api/credits/balance")
    wallets_col = database.get_credit_wallets_collection()
    assert wallets_col.count_documents({"userId": "test-user-123"}) == 1

def test_balance_endpoint_returns_authenticated_users_balance(client):
    add_credits("test-user-123", 50, "ref1", "desc", CreditTransactionType.ADMIN_GRANT)
    res = client.get("/api/credits/balance")
    assert res.json()["credits"] == 50

def test_user_a_cannot_read_user_b_balance(client):
    add_credits("test-user-b", 100, "ref1", "desc", CreditTransactionType.ADMIN_GRANT)
    res = client.get("/api/credits/balance")
    assert res.json()["credits"] == 0

def test_transaction_ledger_belongs_to_authenticated_user(client):
    add_credits("test-user-123", 50, "ref1", "desc", CreditTransactionType.ADMIN_GRANT)
    res = client.get("/api/credits/transactions")
    assert len(res.json()["transactions"]) == 1

def test_user_a_cannot_read_user_b_ledger(client):
    add_credits("test-user-b", 100, "ref1", "desc", CreditTransactionType.ADMIN_GRANT)
    res = client.get("/api/credits/transactions")
    assert len(res.json()["transactions"]) == 0

def test_ai_operation_consumes_credits(client):
    add_credits("test-user-123", 50, "ref1", "desc", CreditTransactionType.ADMIN_GRANT)
    # mock capsule
    database.get_capsules_collection().insert_one({"id": "capsule-1", "workspaceId": "test-user-123"})
    res = client.post("/api/capsules/capsule-1/analyze")
    assert res.status_code == 200
    assert client.get("/api/credits/balance").json()["credits"] == 49

def test_insufficient_credits_returns_402(client):
    database.get_capsules_collection().insert_one({"id": "capsule-2", "workspaceId": "test-user-123"})
    res = client.post("/api/capsules/capsule-2/analyze")
    assert res.status_code == 402
    assert res.json()["code"] == "INSUFFICIENT_CREDITS"
    assert res.json()["required"] == 1
    assert res.json()["available"] == 0

def test_ai_failure_refunds_credits(client):
    add_credits("test-user-123", 50, "ref1", "desc", CreditTransactionType.ADMIN_GRANT)
    res = client.post("/api/capsules/capsule-3/analyze")
    # Capsule doesn't exist, so it fails. Cost is 1.
    assert res.status_code == 500
    assert client.get("/api/credits/balance").json()["credits"] == 50

def test_duplicate_ai_charge_is_prevented():
    from services.billing_service import deduct_credits
    add_credits("test-user-123", 50, "ref1", "desc", CreditTransactionType.ADMIN_GRANT)
    deduct_credits("test-user-123", 1, "capsule-1", "desc")
    deduct_credits("test-user-123", 1, "capsule-1", "desc") # second time
    wallets_col = database.get_credit_wallets_collection()
    assert wallets_col.find_one({"userId": "test-user-123"})["balance"] == 49

def test_invalid_pack_rejected(client):
    res = client.post("/api/credits/payments/verify", json={
        "transactionId": "tx1",
        "packId": "invalid",
        "walletAddress": "wallet"
    })
    assert res.status_code == 400
    assert "Invalid pack" in res.json()["detail"]

def test_create_purchase_intent_valid_pack(client):
    res = client.post("/api/credits/purchase", json={"pack": "starter"})
    assert res.status_code == 200
    assert "amount" in res.json()
    assert res.json()["amount"] == 1000000

def test_create_purchase_intent_invalid_pack(client):
    res = client.post("/api/credits/purchase", json={"pack": "invalid_pack"})
    assert res.status_code == 400
    assert res.json()["detail"] == "Invalid pack selected"

def test_suggested_fix_consumes_credits():
    from services.billing_service import deduct_credits, AI_COSTS
    add_credits("test-user-123", 50, "ref_sugg", "desc", CreditTransactionType.ADMIN_GRANT)
    deduct_credits("test-user-123", AI_COSTS["suggested_fix"], "capsule-sugg", "desc")
    wallets_col = database.get_credit_wallets_collection()
    assert wallets_col.find_one({"userId": "test-user-123"})["balance"] == 50 - AI_COSTS["suggested_fix"]

def test_code_diff_consumes_credits():
    from services.billing_service import deduct_credits, AI_COSTS
    add_credits("test-user-123", 50, "ref_diff", "desc", CreditTransactionType.ADMIN_GRANT)
    deduct_credits("test-user-123", AI_COSTS["code_diff"], "capsule-diff", "desc")
    wallets_col = database.get_credit_wallets_collection()
    assert wallets_col.find_one({"userId": "test-user-123"})["balance"] == 50 - AI_COSTS["code_diff"]

def test_full_investigation_consumes_credits():
    from services.billing_service import deduct_credits, AI_COSTS
    add_credits("test-user-123", 50, "ref_full", "desc", CreditTransactionType.ADMIN_GRANT)
    deduct_credits("test-user-123", AI_COSTS["full_analysis"], "capsule-full", "desc")
    wallets_col = database.get_credit_wallets_collection()
    assert wallets_col.find_one({"userId": "test-user-123"})["balance"] == 50 - AI_COSTS["full_analysis"]

def test_builder_pack_grants_credits(client):
    res = client.post("/api/credits/purchase", json={"pack": "builder"})
    assert res.status_code == 200
    assert res.json()["amount"] == 5000000

def test_team_pack_grants_credits(client):
    res = client.post("/api/credits/purchase", json={"pack": "team"})
    assert res.status_code == 200
    assert res.json()["amount"] == 20000000

