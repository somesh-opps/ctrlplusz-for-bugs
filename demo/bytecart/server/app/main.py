from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .routes import (
    cart,
    checkout,
    health,
    orders,
    payment,
    products,
    reset,
)

app = FastAPI(
    title="ByteCart Backend",
    description="Python FastAPI backend for ByteCart demo with deterministic payment bug reproduction for Ctrl+Z for Bugs",
    version="1.0.0",
)

# Configure CORS origins for development frontend
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(products.router)
app.include_router(cart.router)
app.include_router(checkout.router)
app.include_router(payment.router)
app.include_router(orders.router)
app.include_router(health.router)
app.include_router(reset.router)


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    import sys
    import traceback
    print(f"[ERROR] Unhandled exception on {request.method} {request.url.path}: {exc}", file=sys.stderr)
    traceback.print_exc(file=sys.stderr)
    from fastapi.responses import JSONResponse
    return JSONResponse(
        status_code=500,
        content={
            "success": False,
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": "An unexpected error occurred. Please try again.",
            },
        },
    )


@app.get("/")
def root():
    return {
        "name": "ByteCart Backend",
        "version": "1.0.0",
        "health": "/api/health",
        "products": "/api/products",
    }
