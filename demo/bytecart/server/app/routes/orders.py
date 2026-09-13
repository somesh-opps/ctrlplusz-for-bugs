from fastapi import APIRouter, HTTPException
from ..models.order import DemoOrder
from ..storage import Storage

router = APIRouter(prefix="/api/orders", tags=["orders"])


@router.get("/{order_id}", response_model=DemoOrder)
def get_order(order_id: str):
    order = Storage.get_order(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order
