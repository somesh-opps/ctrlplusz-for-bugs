from typing import List, Optional, Dict, Literal
from pydantic import BaseModel, Field
from .checkout import CustomerInfo


class OrderItem(BaseModel):
    productId: str
    quantity: int


class DemoOrder(BaseModel):
    id: str
    items: List[OrderItem]
    subtotal: int
    discount: int
    tax: int
    total: int
    customer: CustomerInfo
    shipping: Dict[str, str]
    paymentStatus: Literal["pending", "processing", "succeeded", "failed"] = "pending"
    orderStatus: Literal["pending", "confirmed", "cancelled"] = "pending"
    createdAt: str
    paymentId: Optional[str] = None
    requestId: Optional[str] = None
