import time
import uuid
import database
from models import CreditWallet, CreditTransaction, CreditTransactionType
from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError

AI_COSTS = {
    "root_cause": 1,
    "suggested_fix": 1,
    "code_diff": 2,
    "full_analysis": 5
}

CREDIT_PACKS = {
    "starter": {
        "credits": 1,
        "price": 1000000,  # 1 ALGO
        "displayPrice": "1.0 ALGO"
    },
    "builder": {
        "credits": 5,
        "price": 5000000, # 5 ALGO
        "displayPrice": "5.0 ALGO"
    },
    "team": {
        "credits": 20,
        "price": 20000000, # 20 ALGO
        "displayPrice": "20.0 ALGO"
    }
}

class InsufficientCreditsException(Exception):
    def __init__(self, required: int, available: int):
        self.required = required
        self.available = available

def get_wallet(user_id: str) -> CreditWallet:
    wallets_col = database.get_credit_wallets_collection()
    wallet_doc = wallets_col.find_one({"userId": user_id})
    if not wallet_doc:
        initial_balance = 100 if user_id.startswith("demo-") else 0
        wallet = CreditWallet(userId=user_id, balance=initial_balance)
        try:
            wallets_col.insert_one(wallet.model_dump())
            return wallet
        except DuplicateKeyError:
            wallet_doc = wallets_col.find_one({"userId": user_id})
            return CreditWallet(**wallet_doc) if wallet_doc else wallet
    return CreditWallet(**wallet_doc)

def deduct_credits(user_id: str, amount: int, reference_id: str, description: str):
    if amount <= 0:
        return True
    
    # Ensure wallet exists
    wallet = get_wallet(user_id)
    if wallet.balance < amount:
        raise InsufficientCreditsException(required=amount, available=wallet.balance)
    
    wallets_col = database.get_credit_wallets_collection()
    tx_col = database.get_credit_transactions_collection()
    
    # Ensure idempotency
    existing_tx = tx_col.find_one({"referenceId": reference_id, "type": CreditTransactionType.AI_USAGE.value})
    if existing_tx:
        return True # Already deducted
        
    # Atomic deduction
    result = wallets_col.find_one_and_update(
        {"userId": user_id, "balance": {"$gte": amount}},
        {"$inc": {"balance": -amount}, "$set": {"updatedAt": int(time.time() * 1000)}},
        return_document=True
    )
    
    if not result:
        wallet = get_wallet(user_id)
        raise InsufficientCreditsException(required=amount, available=wallet.balance)
        
    tx = CreditTransaction(
        userId=user_id,
        type=CreditTransactionType.AI_USAGE,
        amount=-amount,
        balanceAfter=result["balance"],
        referenceId=reference_id,
        description=description
    )
    
    try:
        tx_col.insert_one(tx.model_dump())
    except DuplicateKeyError:
        pass
        
    return True

def add_credits(user_id: str, amount: int, reference_id: str, description: str, tx_type: CreditTransactionType):
    if amount <= 0:
        return True
        
    wallets_col = database.get_credit_wallets_collection()
    tx_col = database.get_credit_transactions_collection()
    
    existing_tx = tx_col.find_one({"referenceId": reference_id, "type": tx_type.value})
    if existing_tx:
        return True # Already added
        
    # Make sure wallet exists
    get_wallet(user_id)
    
    result = wallets_col.find_one_and_update(
        {"userId": user_id},
        {"$inc": {"balance": amount}, "$set": {"updatedAt": int(time.time() * 1000)}},
        return_document=True
    )
    
    tx = CreditTransaction(
        userId=user_id,
        type=tx_type,
        amount=amount,
        balanceAfter=result["balance"],
        referenceId=reference_id,
        description=description
    )
    
    try:
        tx_col.insert_one(tx.model_dump())
    except DuplicateKeyError:
        pass
        
    return True
