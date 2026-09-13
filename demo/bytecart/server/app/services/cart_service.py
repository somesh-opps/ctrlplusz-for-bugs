from ..models.cart import CartItem, CartItemResponse
from ..storage import Storage


class CartService:
    @staticmethod
    def validate_cart_item(item: CartItem) -> CartItemResponse:
        product = Storage.get_product(item.productId)
        if not product:
            raise ValueError("Product not found")
        return CartItemResponse(success=True, productId=item.productId, quantity=item.quantity)
