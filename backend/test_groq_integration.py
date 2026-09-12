import asyncio
from fastapi.testclient import TestClient
from main import app
from database import get_database, get_capsules_collection
import pytest

client = TestClient(app)

def test_groq_ai_analysis():
    # Insert dummy token bypass or just mock auth
    app.dependency_overrides = {}
    from auth import verify_supabase_token
    app.dependency_overrides[verify_supabase_token] = lambda: "test-user-123"

    # Make sure we have 50 credits
    from models import CreditWallet
    db = get_database()
    wallets = db["credit_wallets"]
    if not wallets.find_one({"userId": "test-user-123"}):
        wallets.insert_one(CreditWallet(userId="test-user-123", balance=50).model_dump())
    else:
        wallets.update_one({"userId": "test-user-123"}, {"$set": {"balance": 50}})

    response = client.post("/api/capsules/f77907ab-d1f4-4d9a-9731-cf10820f7b17/analyze")
    
    print("STATUS:", response.status_code)
    try:
        print("JSON:", response.json())
    except:
        print("TEXT:", response.text)
        
    assert response.status_code == 200

if __name__ == "__main__":
    test_groq_ai_analysis()
