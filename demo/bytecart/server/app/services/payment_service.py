import time
from typing import Any, Dict, List


def create_payment_intent(input_data: Dict[str, Any]) -> Dict[str, Any]:
    print(f"[PAYMENT] Creating demo intent for {input_data.get('customerEmail')} · ₹{input_data.get('amount')}")
    return {
        "paymentIntent": {
            "id": f"pi_demo_{int(time.time() * 1000)}",
            "status": "succeeded",
        }
    }


def process_payment(
    amount: int,
    customer_email: str,
    items: List[Any],
    reproduce_bug: bool = True,
) -> Dict[str, Any]:
    print("[PAYMENT] Processing demo payment...")
    response = create_payment_intent({
        "amount": amount,
        "customerEmail": customer_email,
        "items": items,
    })
    print("[PAYMENT] Payment intent created")

    if reproduce_bug:
        # INTENTIONAL BUG FOR CTRL+Z FOR BUGS:
        # The simulated provider returns 'paymentIntent', but this handler incorrectly accesses 'payment'
        payment_id = response["payment"]["id"]
        return {"paymentId": payment_id, "status": response["paymentIntent"]["status"]}

    return {
        "paymentId": response["paymentIntent"]["id"],
        "status": response["paymentIntent"]["status"],
    }
