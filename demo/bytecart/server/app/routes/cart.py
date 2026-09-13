from fastapi import APIRouter, HTTPException
from ..models.cart import CartItem, CartItemResponse
from ..services.cart_service import CartService

router = APIRouter(prefix="/api/cart", tags=["cart"])


@router.post("", response_model=CartItemResponse)
def add_to_cart(item: CartItem):
    try:
        return CartService.validate_cart_item(item)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
