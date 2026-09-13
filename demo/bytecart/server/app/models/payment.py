from typing import Optional
from pydantic import BaseModel, Field
from .order import DemoOrder


class PaymentRequest(BaseModel):
    orderId: str
    cardLast4: str = Field(min_length=4, max_length=4)
    reproduceBug: bool = False


class PaymentResponse(BaseModel):
    success: bool
    order: DemoOrder
    requestId: str
    paymentIntent: Optional[dict] = None

