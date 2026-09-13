from datetime import datetime, timezone
import uuid
from typing import Dict, List, Optional
from ..models.checkout import CheckoutRequest
from ..models.order import DemoOrder, OrderItem
from ..storage import Storage


class CheckoutService:
    @staticmethod
    def calculate_totals(items: List[OrderItem], coupon: Optional[str] = None) -> Dict[str, int]:
        subtotal = 0
        for item in items:
            product = Storage.get_product(item.productId)
            if product:
                subtotal += product.price * item.quantity

        discount = 0
        if coupon and coupon.strip().upper() == "SAVE20":
            discount = round(subtotal * 0.2)

        taxable = max(0, subtotal - discount)
        tax = round(taxable * 0.18)
        total = taxable + tax

        return {
            "subtotal": subtotal,
            "discount": discount,
            "tax": tax,
            "total": total,
        }

    @staticmethod
    def create_order(request: CheckoutRequest) -> DemoOrder:
        order_items = [OrderItem(productId=item.productId, quantity=item.quantity) for item in request.items]
        totals = CheckoutService.calculate_totals(order_items, request.coupon)
        order_id = f"BC-{uuid.uuid4().hex[:6].upper()}"

        shipping_dict = {
            "address": request.shipping.address,
            "city": request.shipping.city,
            "state": request.shipping.state,
            "postalCode": request.shipping.postalCode,
            "country": request.shipping.country,
        }

        order = DemoOrder(
            id=order_id,
            items=order_items,
            subtotal=totals["subtotal"],
            discount=totals["discount"],
            tax=totals["tax"],
            total=totals["total"],
            customer=request.customer,
            shipping=shipping_dict,
            paymentStatus="pending",
            orderStatus="pending",
            createdAt=datetime.now(timezone.utc).isoformat(),
        )

        Storage.save_order(order)
        print(f"[CHECKOUT] Created {order_id} · ₹{order.total}")
        return order
