import pytest
from fastapi.testclient import TestClient
from server.app.main import app
from server.app.storage import Storage

client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_state():
    Storage.reset_orders()
    yield
    Storage.reset_orders()


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_products_catalog():
    response = client.get("/api/products")
    assert response.status_code == 200
    products = response.json()
    assert len(products) >= 6
    product_ids = [p["id"] for p in products]
    assert "pro-wireless-headphones" in product_ids
    assert "studio-mechanical-keyboard" in product_ids
    assert "halo-smart-desk-lamp" in product_ids


def test_product_detail_success():
    response = client.get("/api/products/pro-wireless-headphones")
    assert response.status_code == 200
    product = response.json()
    assert product["id"] == "pro-wireless-headphones"
    assert product["name"] == "Pro Wireless Headphones"
    assert product["price"] == 8499
    assert len(product["specs"]) > 0


def test_product_detail_not_found():
    response = client.get("/api/products/non-existent-product")
    assert response.status_code == 404
    assert response.json()["detail"] == "Product not found"


def test_cart_validation_success():
    response = client.post("/api/cart", json={"productId": "pro-wireless-headphones", "quantity": 2})
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["productId"] == "pro-wireless-headphones"
    assert data["quantity"] == 2


def test_cart_validation_invalid_product():
    response = client.post("/api/cart", json={"productId": "invalid-id", "quantity": 1})
    assert response.status_code == 404
    assert "not found" in response.json()["detail"].lower()


def test_checkout_and_totals_calculation_with_coupon():
    response = client.post(
        "/api/checkout",
        json={
            "items": [{"productId": "pro-wireless-headphones", "quantity": 1}],
            "coupon": "SAVE20",
            "customer": {"email": "alex@example.com", "name": "Alex Morgan"},
            "shipping": {
                "address": "24 Maker Street",
                "city": "Bengaluru",
                "state": "Karnataka",
                "postalCode": "560001",
                "country": "India",
            },
        },
    )
    assert response.status_code == 200
    order = response.json()
    assert order["id"].startswith("BC-")
    assert order["subtotal"] == 8499
    assert order["discount"] == 1700  # 20% of 8499
    assert order["tax"] == 1224  # 18% of (8499 - 1700)
    assert order["total"] == 8023  # (8499 - 1700) + 1224
    assert order["paymentStatus"] == "pending"
    assert order["orderStatus"] == "pending"


def test_payment_success_path():
    # 1. Create order
    checkout_resp = client.post(
        "/api/checkout",
        json={
            "items": [{"productId": "halo-smart-desk-lamp", "quantity": 1}],
            "customer": {"email": "success@bytecart.local", "name": "Success Buyer"},
            "shipping": {
                "address": "1 Demo Lane",
                "city": "Bengaluru",
                "state": "Karnataka",
                "postalCode": "560001",
                "country": "India",
            },
        },
    )
    order_id = checkout_resp.json()["id"]

    # 2. Process payment with reproduceBug=False
    payment_resp = client.post(
        "/api/payment",
        json={"orderId": order_id, "cardLast4": "4242", "reproduceBug": False},
    )
    assert payment_resp.status_code == 200
    result = payment_resp.json()
    assert result["success"] is True
    assert result["order"]["paymentStatus"] == "succeeded"
    assert result["order"]["orderStatus"] == "confirmed"
    assert result["order"]["paymentId"].startswith("pi_demo_")
    assert result["requestId"].startswith("PAY-")

    # 3. Verify order lookup
    order_resp = client.get(f"/api/orders/{order_id}")
    assert order_resp.status_code == 200
    assert order_resp.json()["paymentStatus"] == "succeeded"


def test_payment_intentional_bug_path(capsys):
    # 1. Create order with headphones and SAVE20
    checkout_resp = client.post(
        "/api/checkout",
        json={
            "items": [{"productId": "pro-wireless-headphones", "quantity": 1}],
            "coupon": "SAVE20",
            "customer": {"email": "bug@bytecart.local", "name": "Bug Reproducer"},
            "shipping": {
                "address": "1 Demo Lane",
                "city": "Bengaluru",
                "state": "Karnataka",
                "postalCode": "560001",
                "country": "India",
            },
        },
    )
    order_id = checkout_resp.json()["id"]

    # 2. Process payment with reproduceBug=True
    payment_resp = client.post(
        "/api/payment",
        json={"orderId": order_id, "cardLast4": "4242", "reproduceBug": True},
    )

    # 3. Verify client receives clean HTTP 500
    assert payment_resp.status_code == 500
    error_json = payment_resp.json()
    assert error_json["success"] is False
    assert error_json["error"]["code"] == "PAYMENT_FAILED"
    assert "Payment" in error_json["error"]["message"]
    assert error_json["requestId"].startswith("PAY-")

    # 4. Verify terminal stderr captured the real KeyError: 'payment' traceback
    captured = capsys.readouterr()
    assert "KeyError: 'payment'" in captured.err or "KeyError: 'payment'" in captured.out
    assert "payment_service.py" in captured.err or "payment_service.py" in captured.out
    assert "[ERROR]" in captured.err or "[ERROR]" in captured.out

    # 5. Verify order is marked as failed
    order_resp = client.get(f"/api/orders/{order_id}")
    assert order_resp.status_code == 200
    failed_order = order_resp.json()
    assert failed_order["paymentStatus"] == "failed"
    assert failed_order["orderStatus"] == "cancelled"
    assert failed_order["requestId"] == error_json["requestId"]


def test_order_lookup_not_found():
    response = client.get("/api/orders/BC-NONEXISTENT")
    assert response.status_code == 404
    assert response.json()["detail"] == "Order not found"


def test_demo_reset():
    # 1. Create order
    checkout_resp = client.post(
        "/api/checkout",
        json={
            "items": [{"productId": "modular-usb-c-dock", "quantity": 1}],
            "customer": {"email": "reset@bytecart.local", "name": "Reset Buyer"},
            "shipping": {
                "address": "1 Demo Lane",
                "city": "Bengaluru",
                "state": "Karnataka",
                "postalCode": "560001",
                "country": "India",
            },
        },
    )
    order_id = checkout_resp.json()["id"]

    # 2. Verify order exists
    assert client.get(f"/api/orders/{order_id}").status_code == 200

    # 3. Reset
    reset_resp = client.post("/api/demo/reset")
    assert reset_resp.status_code == 200
    assert reset_resp.json() == {"success": True}

    # 4. Verify order no longer exists
    assert client.get(f"/api/orders/{order_id}").status_code == 404
