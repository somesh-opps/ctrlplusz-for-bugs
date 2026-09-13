from fastapi.testclient import TestClient
from main import app
import mongomock
import database
import pytest
from unittest.mock import patch, MagicMock

@pytest.fixture(autouse=True)
def setup_mock_db():
    mock_client = mongomock.MongoClient()
    database.set_client(mock_client)
    
    # We must seed 'pro' plan because verify_payment fetches it
    plans_col = database.get_plans_collection()
    plans_col.insert_one({
        "id": "pro", 
        "name": "PRO",
        "description": "Pro plan",
        "price": 99000000,
        "currencyOrAsset": "ALGO",
        "durationDays": 30,
        "features": [],
        "entitlements": {
            "sessions": 100,
            "capsules": 100,
            "aiAnalyses": 5,
            "retentionDays": 7,
            "fullReplay": False,
            "aiAnalysis": False,
            "apiAccess": False,
            "teamCollaboration": False
        }
    })
    
    yield mock_client

@pytest.fixture
def client():
    # conftest.py already overrides verify_supabase_token globally
    return TestClient(app)

def test_verify_payment_requires_auth(client):
    # Temporarily remove the mock for this test
    from auth import verify_supabase_token
    original_mock = app.dependency_overrides.pop(verify_supabase_token, None)
    
    res = client.post("/api/credits/payments/verify", json={
        "transactionId": "TX123",
        "packId": "starter",
        "walletAddress": "VALIDADDRESS123"
    })
    assert res.status_code == 401 or res.status_code == 403
    
    # Restore the mock for other tests
    if original_mock:
        app.dependency_overrides[verify_supabase_token] = original_mock

@patch("algosdk.v2client.algod.AlgodClient.pending_transaction_info")
def test_verify_payment_valid_string_address(mock_pending, client):
    mock_pending.return_value = {
        "confirmed-round": 12345,
        "txn": {
            "txn": {
                "snd": "GD64YIY3TWGDMCNPP553DZPPR6LDUSFQOIJVFDPPXWEG3FVOJCCDBBHU5A",
                "rcv": "2VUXHYQGHVNANQP7D4BGRVOFKKPZX4XDCF3YXH25WSHZVCTHWOIAGPSVQ4",
                "amt": 99000000,
                "type": "pay",
                "gh": "SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI="
            }
        }
    }
    
    with patch("config.ALGORAND_RECEIVER_ADDRESS", "2VUXHYQGHVNANQP7D4BGRVOFKKPZX4XDCF3YXH25WSHZVCTHWOIAGPSVQ4"):
        with patch("config.ALGORAND_NETWORK", "testnet"):
            res = client.post("/api/credits/payments/verify", json={
                "transactionId": "TX_REAL_STRING",
                "packId": "starter",
                "walletAddress": "GD64YIY3TWGDMCNPP553DZPPR6LDUSFQOIJVFDPPXWEG3FVOJCCDBBHU5A"
            })
            assert res.status_code == 200
            data = res.json()
            assert data["success"] is True

@patch("algosdk.v2client.algod.AlgodClient.pending_transaction_info")
def test_verify_payment_invalid_sender_address(mock_pending, client):
    mock_pending.return_value = {
        "confirmed-round": 12345,
        "txn": {
            "txn": {
                "snd": "BAD_ADDRESS_123",
                "rcv": "2VUXHYQGHVNANQP7D4BGRVOFKKPZX4XDCF3YXH25WSHZVCTHWOIAGPSVQ4",
                "amt": 99000000,
                "type": "pay",
                "gh": "SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI="
            }
        }
    }
    with patch("config.ALGORAND_RECEIVER_ADDRESS", "2VUXHYQGHVNANQP7D4BGRVOFKKPZX4XDCF3YXH25WSHZVCTHWOIAGPSVQ4"):
        with patch("config.ALGORAND_NETWORK", "testnet"):
            res = client.post("/api/credits/payments/verify", json={
                "transactionId": "TX_BAD",
                "packId": "starter",
                "walletAddress": "GD64YIY3TWGDMCNPP553DZPPR6LDUSFQOIJVFDPPXWEG3FVOJCCDBBHU5A"
            })
            assert res.status_code == 422
            assert "malformed" in res.json()["detail"]

@patch("algosdk.v2client.algod.AlgodClient.pending_transaction_info")
def test_verify_payment_incorrect_sender(mock_pending, client):
    mock_pending.return_value = {
        "confirmed-round": 12345,
        "txn": {
            "txn": {
                "snd": "GD64YIY3TWGDMCNPP553DZPPR6LDUSFQOIJVFDPPXWEG3FVOJCCDBBHU5A",
                "rcv": "2VUXHYQGHVNANQP7D4BGRVOFKKPZX4XDCF3YXH25WSHZVCTHWOIAGPSVQ4",
                "amt": 99000000,
                "type": "pay",
                "gh": "SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI="
            }
        }
    }
    with patch("config.ALGORAND_RECEIVER_ADDRESS", "2VUXHYQGHVNANQP7D4BGRVOFKKPZX4XDCF3YXH25WSHZVCTHWOIAGPSVQ4"):
        with patch("config.ALGORAND_NETWORK", "testnet"):
            res = client.post("/api/credits/payments/verify", json={
                "transactionId": "TX_INCORRECT",
                "packId": "starter",
                "walletAddress": "SOMEOTHERADDRESS123"
            })
            assert res.status_code == 400
            assert "Sender mismatch" in res.json()["detail"]

