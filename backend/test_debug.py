import pytest
from fastapi.testclient import TestClient
from main import app
import database
import mongomock
from unittest.mock import patch
import base64
from algosdk import encoding

# Mock database
mock_client = mongomock.MongoClient()
database.set_client(mock_client)
database.init_indexes()
client = TestClient(app)

def mock_algod_pending_txn(sender_addr, receiver_addr, amount, gen_hash="SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI=", type="pay", confirmed_round=1000):
    def _mock(*args, **kwargs):
        snd_b64 = base64.b64encode(encoding.decode_address(sender_addr)).decode("utf-8")
        rcv_b64 = base64.b64encode(encoding.decode_address(receiver_addr)).decode("utf-8")
        return {
            "confirmed-round": confirmed_round,
            "txn": {
                "txn": {
                    "type": type,
                    "snd": snd_b64,
                    "rcv": rcv_b64,
                    "amt": amount,
                    "gh": gen_hash
                }
            }
        }
    return _mock

@patch("algosdk.v2client.algod.AlgodClient.pending_transaction_info")
def test_debug(mock_pending):
    import config
    config.ALGORAND_RECEIVER_ADDRESS = "7Z5PWO2C6LFNQFGHWKSK5H47IUXTUO43OADJQ5Q32RWU5JCZ2D542CPB34"
    sender = "2UBDNISVNPGWMSB56IPJIPDYWB5IRSUFHSWOPJWIG24YUZUVFBDVKUHENM"
    
    client.get("/api/billing/plans") # init plans
    mock_pending.side_effect = mock_algod_pending_txn(
        sender, config.ALGORAND_RECEIVER_ADDRESS, 1000000
    )
    
    response = client.post("/api/billing/payments/verify", json={
        "transactionId": "MOCKTXID123",
        "planId": "pro",
        "walletAddress": sender
    })
    print(response.json())
