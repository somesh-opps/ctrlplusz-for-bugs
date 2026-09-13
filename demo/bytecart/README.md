# ByteCart

ByteCart is a polished full-stack e-commerce demonstration built to reproduce a realistic, deterministic payment failure for **Ctrl+Z for Bugs**. It is intentionally a hackathon demo, not a production commerce platform: no real payment gateway is connected, card data is never stored, and the payment service is simulated in memory.

## Technology stack

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS, Wouter, Radix UI.
- **Backend**: Python 3.11+ (Python 3.12), FastAPI, Uvicorn, Pydantic v2, pytest.
- **Data & State**: In-memory thread-safe order and catalog storage.

## Installation and running

### 1. Python Backend

```bash
# Create and activate virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install Python requirements
pip install -r server/requirements.txt

# Run the FastAPI backend server on port 8000
uvicorn server.app.main:app --reload --port 8000
```

Run Python tests:
```bash
pytest server/tests -v
```

### 2. Frontend

```bash
# Install frontend dependencies (if not already installed)
pnpm install

# Start Vite dev server on port 3000 (proxies /api to http://127.0.0.1:8000)
pnpm run dev
```

Build the frontend bundle:
```bash
pnpm run build
```

Check TypeScript types:
```bash
pnpm run check
```

## Demo flow

1. Open ByteCart in the browser (`http://localhost:3000/`).
2. Add **Pro Wireless Headphones** to the cart.
3. Open the cart and apply the coupon **SAVE20**.
4. Proceed to checkout and submit the pre-filled demo details, or replace them with other dummy values.
5. The checkout detects the documented reproduction condition and routes through the payment-processing state.
6. The simulated Python backend creates a payment response with `paymentIntent.id`.
7. The intentionally buggy handler in `server/app/services/payment_service.py` reads `response["payment"]["id"]` instead, producing a genuine Python `KeyError: 'payment'`.
8. The backend logs the timestamp, request reference, error, and full Python traceback to the VS Code terminal, while the browser receives a clean HTTP 500 payment-failed experience.
9. Ctrl+Z for Bugs can capture the real terminal failure, inspect its source location, analyze it, and replay the investigation.

To demonstrate the success path, complete checkout without the `SAVE20` + Pro Wireless Headphones combination. The normal payment path reads `response["paymentIntent"]["id"]` and reaches the success page.

## REST API contract

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/products` | Return the catalog |
| GET | `/api/products/:id` | Return one product |
| POST | `/api/cart` | Validate a cart line |
| POST | `/api/checkout` | Create an in-memory order and calculate totals |
| POST | `/api/payment` | Run the simulated payment success or bug path |
| GET | `/api/orders/:id` | Retrieve an order |
| POST | `/api/demo/reset` | Clear in-memory orders for a repeatable demo |
| GET | `/api/health` | Backend health check |

## Intentional bug

The bug is located in `server/app/services/payment_service.py`, inside `process_payment()`. The simulated payment provider returns:

```python
{
    "paymentIntent": {
        "id": "pi_demo_123",
        "status": "succeeded"
    }
}
```

When `reproduce_bug` is True, the handler intentionally assumes a nonexistent `payment` dictionary key and evaluates `response["payment"]["id"]`. This creates the real runtime exception:

```text
KeyError: 'payment'
```

The traceback points to `server/app/services/payment_service.py` and is logged by the payment procedure before the browser receives the sanitized HTTP 500 response. No raw stack trace is shown to customers.

## Reproduction condition

The frontend sets `reproduceBug` to true only when the cart contains **Pro Wireless Headphones** and the coupon **SAVE20** is active. This is deterministic and does not depend on randomness or timing. Restarting the server resets the in-memory order state, so the same journey can be repeated for a live demo.

## Safety note

ByteCart never processes real payments. The checkout uses dummy card values, only sends the last four digits to the backend, never logs CVV or full card numbers, and does not integrate Stripe, Razorpay, PayPal, banking, or any other real payment provider. It is designed to run alongside the existing Ctrl+Z for Bugs VS Code extension by producing a clean, reproducible backend runtime failure in the terminal.
