from pydantic import BaseModel, Field


class CartItem(BaseModel):
    productId: str
    quantity: int = Field(default=1, ge=1, le=10)


class CartItemResponse(BaseModel):
    success: bool = True
    productId: str
    quantity: int
