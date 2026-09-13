from typing import List, Optional
from fastapi import APIRouter, HTTPException, Depends
from auth import verify_supabase_token
from pydantic import BaseModel
import time
import uuid
from algosdk.v2client import algod
import base64
import config
from models import PaymentRecord, PaymentStatus, PaymentVerifyRequest

import database
from models import (
    GenericResponse, CreditWallet, CreditTransaction, CreditTransactionType
)
from pymongo.errors import DuplicateKeyError
from services.billing_service import CREDIT_PACKS, get_wallet, add_credits

router = APIRouter(prefix="/api/credits", tags=["Credits"])

@router.get("/balance")
def get_balance(user_id: str = Depends(verify_supabase_token)):
    from services.billing_service import AI_COSTS
    wallet = get_wallet(user_id)
    return {"success": True, "credits": wallet.balance, "costs": AI_COSTS}

@router.get("/transactions")
def get_transactions(user_id: str = Depends(verify_supabase_token)):
    tx_col = database.get_credit_transactions_collection()
    cursor = tx_col.find({"userId": user_id}).sort("createdAt", -1).limit(50)
    transactions = []
    for doc in cursor:
        doc.pop("_id", None)
        transactions.append(doc)
    return {"success": True, "transactions": transactions}

@router.post("/payments/verify", response_model=GenericResponse)
def verify_payment(req: PaymentVerifyRequest, user_id: str = Depends(verify_supabase_token)):
    if config.ALGORAND_NETWORK != "testnet":
        raise HTTPException(status_code=400, detail="Only TestNet is supported for payments.")
        
    pack = CREDIT_PACKS.get(req.packId)
    if not pack:
        raise HTTPException(status_code=400, detail="Invalid pack selected.")
    
    # Connect to Algod
    algod_client = algod.AlgodClient(
        config.ALGORAND_ALGOD_TOKEN, 
        config.ALGORAND_ALGOD_URL,
        headers={"X-Algo-API-Token": config.ALGORAND_ALGOD_TOKEN} if config.ALGORAND_ALGOD_TOKEN else {}
    )
    
    try:
        tx_info = algod_client.pending_transaction_info(req.transactionId)
        if not tx_info:
            raise HTTPException(status_code=404, detail="Transaction not found on Algorand network.")
    except Exception as e:
        if "does not exist" in str(e).lower() or "not found" in str(e).lower():
            raise HTTPException(status_code=404, detail="Transaction not found.")
        raise HTTPException(status_code=500, detail=f"Algod query failed: {str(e)}")

    confirmed_round = tx_info.get("confirmed-round", 0)
    if confirmed_round <= 0:
        raise HTTPException(status_code=400, detail="Transaction is not yet confirmed.")
        
    txn = tx_info.get("txn", {}).get("txn", {})
    
    if txn.get("type") != "pay":
        raise HTTPException(status_code=400, detail="Transaction type must be 'pay'.")
        
    from algosdk import encoding
    import binascii
    sender_val = txn.get("snd")
    if not sender_val:
        raise HTTPException(status_code=400, detail="Missing sender.")
    
    if encoding.is_valid_address(sender_val):
        actual_sender = sender_val
    else:
        try:
            actual_sender = encoding.encode_address(base64.b64decode(sender_val))
        except binascii.Error:
            raise HTTPException(status_code=422, detail="Sender address representation is malformed.")
    if actual_sender != req.walletAddress:
        raise HTTPException(status_code=400, detail=f"Sender mismatch. Expected {req.walletAddress}")
        
    receiver_val = txn.get("rcv")
    if not receiver_val:
        raise HTTPException(status_code=400, detail="Missing receiver.")
    
    if encoding.is_valid_address(receiver_val):
        actual_receiver = receiver_val
    else:
        try:
            actual_receiver = encoding.encode_address(base64.b64decode(receiver_val))
        except binascii.Error:
            raise HTTPException(status_code=422, detail="Receiver address representation is malformed.")
    expected_receiver = config.ALGORAND_RECEIVER_ADDRESS
    if not expected_receiver or actual_receiver != expected_receiver:
        raise HTTPException(status_code=400, detail="Receiver mismatch.")
        
    actual_amount = txn.get("amt", 0)
    if actual_amount != pack["price"]:
        raise HTTPException(status_code=400, detail=f"Amount mismatch. Expected {pack['price']} microALGO, got {actual_amount}.")
        
    gen_hash = txn.get("gh")
    if gen_hash != "SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI=":
        raise HTTPException(status_code=400, detail="Transaction must be on TestNet.")

    if tx_info.get("pool-error"):
        raise HTTPException(status_code=400, detail=f"Transaction pool error: {tx_info.get('pool-error')}")

    # Idempotency check via Payment collection
    payments_col = database.get_payments_collection()
    existing_payment = payments_col.find_one({"transactionId": req.transactionId})
    if existing_payment:
        return GenericResponse(success=True, message="Transaction already verified and processed.")
        
    payment_record = PaymentRecord(
        paymentId=f"pay_{uuid.uuid4().hex[:12]}",
        workspaceId=user_id, # Re-using workspaceId field for user_id to avoid schema change for PaymentRecord if strict
        packId=req.packId,
        transactionId=req.transactionId,
        walletAddress=actual_sender,
        receiverAddress=actual_receiver,
        network="testnet",
        assetId="ALGO",
        amount=actual_amount,
        status=PaymentStatus.VERIFIED,
        verifiedAt=int(time.time() * 1000)
    )
    
    try:
        payments_col.insert_one(payment_record.model_dump())
    except DuplicateKeyError:
        return GenericResponse(success=True, message="Transaction already verified and processed.")
        
    # Grant credits
    add_credits(
        user_id=user_id,
        amount=pack["credits"],
        reference_id=req.transactionId,
        description=f"Purchased {req.packId} pack",
        tx_type=CreditTransactionType.PURCHASE
    )
    
    return GenericResponse(success=True, message=f"Payment verified and {pack['credits']} credits added.")

@router.get("/payments/params")
def get_payment_params():
    algod_client = algod.AlgodClient(
        config.ALGORAND_ALGOD_TOKEN, 
        config.ALGORAND_ALGOD_URL,
        headers={"X-Algo-API-Token": config.ALGORAND_ALGOD_TOKEN} if config.ALGORAND_ALGOD_TOKEN else {}
    )
    try:
        params = algod_client.suggested_params()
        return {
            "success": True,
            "params": {
                "fee": params.fee,
                "firstRound": params.first,
                "lastRound": params.last,
                "genesisID": params.gen,
                "genesisHash": params.gh
            },
            "receiver": config.ALGORAND_RECEIVER_ADDRESS
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/packs")
def get_packs():
    from services.billing_service import CREDIT_PACKS
    packs = []
    for k, v in CREDIT_PACKS.items():
        packs.append({
            "id": k,
            "credits": v["credits"],
            "price": v["price"],
            "displayPrice": v.get("displayPrice", "")
        })
    return {"success": True, "packs": packs}


def get_current_workspace_id(user_id: str = Depends(verify_supabase_token)) -> str:
    # A user has exactly one default workspace for now
    ws_id = f"workspace-{user_id}"
    if database.check_connection():
        workspaces_col = database.get_workspaces_collection()
        if workspaces_col.count_documents({"id": ws_id}) == 0:
            from models import Workspace
            ws = Workspace(id=ws_id, name="My Workspace", ownerId=user_id)
            try:
                workspaces_col.insert_one(ws.model_dump())
            except DuplicateKeyError:
                pass
    return ws_id


from pydantic import BaseModel
class PurchaseRequest(BaseModel):
    pack: str

@router.post("/purchase")
def create_purchase_intent(req: PurchaseRequest, user_id: str = Depends(verify_supabase_token)):
    from services.billing_service import CREDIT_PACKS
    
    if req.pack not in CREDIT_PACKS:
        raise HTTPException(status_code=400, detail="Invalid pack selected")
        
    pack_data = CREDIT_PACKS[req.pack]
    
    # Generate payment parameters
    algod_client = algod.AlgodClient(
        config.ALGORAND_ALGOD_TOKEN, 
        config.ALGORAND_ALGOD_URL,
        headers={"X-Algo-API-Token": config.ALGORAND_ALGOD_TOKEN} if config.ALGORAND_ALGOD_TOKEN else {}
    )
    try:
        params = algod_client.suggested_params()
        return {
            "success": True,
            "receiver": config.ALGORAND_RECEIVER_ADDRESS,
            "amount": pack_data["price"],
            "params": {
                "fee": params.fee,
                "firstRound": params.first,
                "lastRound": params.last,
                "genesisID": params.gen,
                "genesisHash": params.gh
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
