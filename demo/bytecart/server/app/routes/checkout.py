from fastapi import APIRouter
from ..models.checkout import CheckoutRequest
from ..models.order import DemoOrder
from ..services.checkout_service import CheckoutService

router = APIRouter(prefix="/api/checkout", tags=["checkout"])


@router.post("", response_model=DemoOrder)
def checkout(request: CheckoutRequest):
    return CheckoutService.create_order(request)
