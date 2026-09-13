from datetime import datetime, timezone
import sys
import traceback
import uuid
from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
from ..models.payment import PaymentRequest, PaymentResponse
from ..services.payment_service import process_payment
from ..storage import Storage

router = APIRouter(prefix="/api/payment", tags=["payment"])


@router.post("", response_model=PaymentResponse)
def payment(request: PaymentRequest):
    order = Storage.get_order(request.orderId)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    order.paymentStatus = "processing"
    request_id = f"PAY-{uuid.uuid4().hex[:6].upper()}"
    order.requestId = request_id

    payment_items = []
    for item in order.items:
        product = Storage.get_product(item.productId)
        if product:
            payment_items.append({"product": product.model_dump(), "quantity": item.quantity})

    try:
        result = process_payment(
            amount=order.total,
            customer_email=order.customer.email,
            items=payment_items,
            reproduce_bug=request.reproduceBug,
        )
        order.paymentStatus = "succeeded"
        order.orderStatus = "confirmed"
        order.paymentId = result["paymentId"]
        return PaymentResponse(
            success=True,
            order=order,
            requestId=request_id,
            paymentIntent={"id": result["paymentId"], "status": result.get("status", "succeeded")},
        )
    except Exception as exc:
        order.paymentStatus = "failed"
        order.orderStatus = "cancelled"
        iso_timestamp = datetime.now(timezone.utc).isoformat()
        print(f"[ERROR] {iso_timestamp} POST /api/payment {request_id}", file=sys.stderr)
        traceback.print_exc(file=sys.stderr)
        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "error": {
                    "code": "PAYMENT_FAILED",
                    "message": "Payment could not be completed. Please try again.",
                },
                "requestId": request_id,
            },
        )
