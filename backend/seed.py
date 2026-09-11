import sys
from pathlib import Path

# Add backend directory to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from database import check_connection, get_capsules_collection, init_indexes
from services.sanitizer import sanitize_data

DEMO_CAPSULES = [
    {
        "id": "demo-dev-001",
        "source": "development",
        "timestamp": 1757570010000,
        "status": "Detected",
        "error": {
            "name": "TypeError",
            "message": "Cannot read properties of undefined (reading 'map')",
            "stack": (
                "TypeError: Cannot read properties of undefined (reading 'map')\n"
                "    at renderList (src/components/UserList.tsx:42:21)\n"
                "    at UserDashboard (src/pages/Dashboard.tsx:18:12)\n"
                "    at renderWithHooks (node_modules/react-dom/cjs/react-dom.development.js:14985:18)"
            ),
            "code": "ERR_UNCAUGHT_TYPE_ERROR",
            "file": "src/components/UserList.tsx",
            "line": 42,
            "column": 21,
        },
        "events": [
            {
                "timestamp": 1757570001000,
                "type": "terminal_command",
                "source": "vscode",
                "data": {"command": "npm run dev", "directory": "~/projects/dashboard"},
            },
            {
                "timestamp": 1757570005000,
                "type": "file_change",
                "source": "vscode",
                "data": {"file": "src/components/UserList.tsx", "diff": "+ const users = props.data.users;"},
            },
            {
                "timestamp": 1757570008000,
                "type": "console_error",
                "source": "browser_runtime",
                "data": {"message": "Uncaught TypeError: Cannot read properties of undefined (reading 'map')"},
            },
            {
                "timestamp": 1757570010000,
                "type": "terminal_error",
                "source": "vscode",
                "data": {
                    "compiler": "vite v5.2.0",
                    "status": "error",
                    "output": "src/components/UserList.tsx(42,21): error TS2532: Object is possibly 'undefined'.",
                },
            },
        ],
        "state": {
            "route": "/dashboard/users",
            "page": "Dashboard",
            "component": "UserList",
            "stateData": {"isLoading": False, "userData": None},
            "userMetadata": {"developer": "dev-alice", "editor": "VS Code 1.88.0"},
        },
        "network": [
            {
                "timestamp": 1757570006000,
                "method": "GET",
                "url": "http://localhost:8000/api/users",
                "status": 200,
                "duration": 45.2,
                "requestMetadata": {"headers": {"Accept": "application/json"}},
                "responseMetadata": {"headers": {"Content-Type": "application/json"}, "bodyPreview": "{\"data\": []}"},
            }
        ],
        "environment": {
            "os": "Windows 11",
            "osVersion": "10.0.22631",
            "runtime": "Node.js",
            "runtimeVersion": "v20.11.0",
            "device": "x86_64 PC",
            "envVars": {"NODE_ENV": "development"},
        },
        "gitContext": {
            "repository": "github.com/org/bug-replay-demo",
            "branch": "feature/auth-refresh",
            "commit": "a3f891b2c",
            "changedFiles": ["src/components/UserList.tsx", "src/pages/Dashboard.tsx"],
            "author": "Alice Dev <alice@example.com>",
        },
        "aiAnalysis": {
            "summary": "Accessing .map() on undefined property `users` when API returns empty payload structure.",
            "rootCause": "`props.data` does not guarantee a `users` key when the backend returns `data: []`.",
            "evidence": [
                "API response was `{\"data\": []}`",
                "UserList.tsx line 42 directly executes `props.data.users.map(...)` without optional chaining.",
            ],
            "suggestedFix": "Use optional chaining and default fallback: `(props.data?.users ?? []).map(...)`",
            "confidence": 0.95,
        },
    },
    {
        "id": "demo-prod-002",
        "source": "production",
        "timestamp": 1757570150000,
        "status": "Investigating",
        "error": {
            "name": "InternalServerError",
            "message": "HTTP 500: Database lock timeout during order placement",
            "stack": (
                "Error: HTTP 500: Database lock timeout during order placement\n"
                "    at OrderService.submitOrder (src/services/order.ts:88:13)\n"
                "    at async handleCheckout (src/controllers/checkout.ts:34:5)"
            ),
            "code": 500,
            "file": "src/services/order.ts",
            "line": 88,
            "column": 13,
        },
        "events": [
            {
                "timestamp": 1757570140000,
                "type": "navigation",
                "source": "production_sdk",
                "data": {"from": "/cart", "to": "/checkout"},
            },
            {
                "timestamp": 1757570145000,
                "type": "user_action",
                "source": "production_sdk",
                "data": {"action": "click", "element": "button#place-order-btn", "text": "Place Order"},
            },
            {
                "timestamp": 1757570147000,
                "type": "network_request",
                "source": "production_sdk",
                "data": {"endpoint": "/api/v1/orders/create", "orderTotal": 149.99},
            },
            {
                "timestamp": 1757570150000,
                "type": "exception",
                "source": "production_sdk",
                "data": {"error": "Server responded with 500 Internal Server Error"},
            },
        ],
        "state": {
            "route": "/checkout",
            "page": "CheckoutPage",
            "component": "OrderSummary",
            "stateData": {"cartId": "cart_88219", "itemCount": 3, "step": "payment_submitted"},
            "userMetadata": {"tier": "gold", "region": "us-east-1"},
        },
        "network": [
            {
                "timestamp": 1757570147000,
                "method": "POST",
                "url": "https://api.example.com/api/v1/orders/create",
                "status": 500,
                "duration": 3012.5,
                "requestMetadata": {"cartId": "cart_88219", "paymentMethod": "card"},
                "responseMetadata": {"error": "DB_LOCK_TIMEOUT", "traceId": "tr_99a8b1"},
            }
        ],
        "environment": {
            "browser": "Chrome",
            "browserVersion": "122.0.6261.128",
            "os": "macOS",
            "osVersion": "14.3.1",
            "appVersion": "v2.4.1",
            "device": "MacBookPro18,1",
        },
        "gitContext": {
            "repository": "github.com/org/production-app",
            "branch": "main",
            "commit": "f901c27e",
        },
        "aiAnalysis": {
            "summary": "PostgreSQL transaction deadlock in high-concurrency order creation pipeline.",
            "rootCause": "Concurrent stock update locks conflicted on product ID #4012 during flash sale.",
            "evidence": ["HTTP status 500 with response payload `DB_LOCK_TIMEOUT` and duration > 3000ms"],
            "suggestedFix": "Use row-level locking with NOWAIT and an exponential retry strategy or Redis reservation queue.",
            "confidence": 0.89,
        },
    },
    {
        "id": "demo-prod-003",
        "source": "production",
        "timestamp": 1757570220000,
        "status": "Fix Proposed",
        "error": {
            "name": "GatewayTimeoutError",
            "message": "Network request to /api/inventory/reserve exceeded 30000ms timeout",
            "stack": (
                "TimeoutError: Request timed out\n"
                "    at fetchWithTimeout (src/utils/http.ts:25:11)\n"
                "    at checkInventory (src/services/inventory.ts:15:9)"
            ),
            "code": "ETIMEDOUT",
            "file": "src/services/inventory.ts",
            "line": 15,
            "column": 9,
        },
        "events": [
            {
                "timestamp": 1757570190000,
                "type": "network_request",
                "source": "production_sdk",
                "data": {"method": "POST", "path": "/api/inventory/reserve"},
            },
            {
                "timestamp": 1757570220000,
                "type": "terminal_error",
                "source": "production_sdk",
                "data": {"message": "ETIMEDOUT connection to downstream inventory service"},
            },
        ],
        "state": {
            "route": "/products/reserve",
            "page": "ProductDetail",
            "component": "ReserveButton",
            "stateData": {"isSubmitting": True},
        },
        "network": [
            {
                "timestamp": 1757570190000,
                "method": "POST",
                "url": "https://api.example.com/api/inventory/reserve",
                "status": 504,
                "duration": 30000.0,
                "requestMetadata": {"productId": "prod_102", "quantity": 1},
                "responseMetadata": {"error": "Gateway Timeout"},
            }
        ],
        "environment": {
            "browser": "Safari",
            "browserVersion": "17.2",
            "os": "iOS",
            "osVersion": "17.2",
            "appVersion": "v2.4.0",
            "device": "iPhone 15 Pro",
        },
        "aiAnalysis": {
            "summary": "Upstream microservice unresponsive, triggering gateway 504 timeout.",
            "rootCause": "Downstream inventory RPC pool exhausted under peak traffic.",
            "suggestedFix": "Implement circuit breaker pattern with quick fallback to cached reservation estimates.",
            "confidence": 0.92,
        },
    },
    {
        "id": "demo-dev-004",
        "source": "development",
        "timestamp": 1757570300000,
        "status": "Verified",
        "error": {
            "name": "InvariantViolation",
            "message": "Minified React error #310: Rendered fewer hooks than expected.",
            "stack": (
                "Error: Minified React error #310\n"
                "    at updateWorkInProgressHook (node_modules/react-dom/cjs/react-dom.development.js:15421:13)\n"
                "    at useMemo (node_modules/react-dom/cjs/react-dom.development.js:15890:21)\n"
                "    at CheckoutModal (src/components/CheckoutModal.tsx:28:19)"
            ),
            "file": "src/components/CheckoutModal.tsx",
            "line": 28,
            "column": 19,
        },
        "events": [
            {
                "timestamp": 1757570295000,
                "type": "click",
                "source": "browser",
                "data": {"target": "button.open-checkout"},
            },
            {
                "timestamp": 1757570300000,
                "type": "exception",
                "source": "browser",
                "data": {"error": "Rendered fewer hooks than expected."},
            },
        ],
        "state": {
            "route": "/cart",
            "component": "CheckoutModal",
            "stateData": {"isOpen": True, "conditionMet": False},
        },
        "environment": {
            "os": "Windows 11",
            "runtime": "Node.js",
            "runtimeVersion": "v20.11.0",
            "browser": "Edge",
            "browserVersion": "123.0",
        },
        "gitContext": {
            "repository": "github.com/org/bug-replay-demo",
            "branch": "feature/modal-refactor",
            "commit": "c47d8e20",
            "changedFiles": ["src/components/CheckoutModal.tsx"],
        },
        "aiAnalysis": {
            "summary": "React hooks called conditionally inside CheckoutModal component.",
            "rootCause": "`useMemo` was placed after an early return `if (!isOpen) return null;` condition.",
            "suggestedFix": "Move all `useMemo` and `useEffect` calls above conditional return statements.",
            "confidence": 0.99,
        },
    },
]


def seed_database():
    """Seeds demo capsules into MongoDB Atlas."""
    print("Connecting to MongoDB for seeding...")
    is_connected = check_connection()
    if not is_connected:
        print("WARNING: Could not connect to MongoDB. Ensure MONGODB_URI is set in .env")
        return False

    init_indexes()
    collection = get_capsules_collection()

    inserted_count = 0
    updated_count = 0

    for capsule in DEMO_CAPSULES:
        sanitized = sanitize_data(capsule)
        capsule_id = sanitized["id"]
        result = collection.replace_one({"id": capsule_id}, sanitized, upsert=True)
        if result.upserted_id:
            inserted_count += 1
        else:
            updated_count += 1

    print(f"Seeding completed successfully!")
    print(f"Total processed: {len(DEMO_CAPSULES)} (Inserted: {inserted_count}, Updated: {updated_count})")
    return True


def seed_via_http(base_url="http://localhost:8000"):
    """Seeds demo capsules by calling the live REST API."""
    import requests
    print(f"Seeding via REST API ({base_url})...")
    inserted = 0
    updated = 0
    for capsule in DEMO_CAPSULES:
        res = requests.post(f"{base_url}/api/capsules/", json=capsule)
        if res.status_code == 201:
            inserted += 1
        elif res.status_code == 409:
            # Already exists, try patch
            patch_res = requests.patch(f"{base_url}/api/capsules/{capsule['id']}", json=capsule)
            if patch_res.status_code == 200:
                updated += 1
        else:
            print(f"Warning: Failed to seed {capsule['id']}: {res.status_code} {res.text}")
    print(f"HTTP Seeding completed! (Inserted: {inserted}, Updated: {updated})")
    return True


if __name__ == "__main__":
    if "--http" in sys.argv:
        success = seed_via_http()
    else:
        success = seed_database()
    if not success:
        sys.exit(1)
