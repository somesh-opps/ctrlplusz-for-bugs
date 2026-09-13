# ByteCart Python Backend

FastAPI backend for ByteCart, built to reproduce a deterministic payment failure for **Ctrl+Z for Bugs**.

## Technology Stack

- Python 3.11+ (Python 3.12)
- FastAPI
- Uvicorn
- Pydantic v2
- pytest

## Architecture

```
server/
├── app/
│   ├── __init__.py
│   ├── main.py                    # FastAPI entry point & CORS configuration
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── products.py            # GET /api/products, GET /api/products/{id}
│   │   ├── cart.py                # POST /api/cart
│   │   ├── checkout.py            # POST /api/checkout
│   │   ├── payment.py             # POST /api/payment (triggers bug & handles error)
│   │   ├── orders.py              # GET /api/orders/{id}
│   │   ├── health.py              # GET /api/health
│   │   └── reset.py               # POST /api/demo/reset
│   ├── services/
│   │   ├── __init__.py
│   │   ├── product_service.py     # Product retrieval
│   │   ├── cart_service.py        # Cart line validation
│   │   ├── checkout_service.py    # Totals calculation & order creation
│   │   └── payment_service.py     # Intent creation & intentional payment bug
│   ├── models/
│   │   ├── __init__.py
│   │   ├── product.py             # Product & ProductSpec schemas
│   │   ├── cart.py                # CartItem & CartItemResponse schemas
│   │   ├── checkout.py            # CheckoutRequest, CustomerInfo, ShippingInfo
│   │   ├── payment.py             # PaymentRequest & PaymentResponse schemas
│   │   └── order.py               # DemoOrder & OrderItem schemas
│   └── storage.py                 # Thread-safe in-memory catalog and orders store
├── tests/
│   ├── __init__.py
│   └── test_backend.py            # Pytest test suite
└── requirements.txt
```

## Setup & Running

1. Create and activate virtual environment:
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r server/requirements.txt
```

2. Run the development server on port 8000:
```bash
uvicorn server.app.main:app --reload --port 8000
```

3. Run the automated test suite:
```bash
pytest server/tests -v
```

## Intentional Bug for Ctrl+Z for Bugs

The bug is located in `server/app/services/payment_service.py` inside `process_payment()`.

When `reproduce_bug=True` (triggered by cart containing **Pro Wireless Headphones** and coupon **SAVE20**):
```python
# INTENTIONAL BUG FOR CTRL+Z FOR BUGS:
# The simulated provider returns 'paymentIntent', but this handler incorrectly accesses 'payment'
payment_id = response["payment"]["id"]
```
This produces a genuine Python runtime exception:
```
KeyError: 'payment'
```
The full traceback pointing to `payment_service.py` is output to the terminal / stderr, while the browser receives a clean HTTP 500 response.
