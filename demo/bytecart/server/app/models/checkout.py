from typing import List, Optional
from pydantic import BaseModel, Field
from .cart import CartItem


class CustomerInfo(BaseModel):
    email: str = Field(min_length=3)
    name: str = Field(min_length=2)


class ShippingInfo(BaseModel):
    address: str = Field(min_length=3)
    city: str = Field(min_length=2)
    state: str = Field(min_length=2)
    postalCode: str = Field(min_length=4)
    country: str = Field(min_length=2)


class CheckoutRequest(BaseModel):
    items: List[CartItem] = Field(min_length=1)
    coupon: Optional[str] = None
    customer: CustomerInfo
    shipping: ShippingInfo
