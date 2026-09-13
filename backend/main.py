import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

import database
from config import CORS_ORIGINS
from database import init_indexes
from routes.capsules import router as capsules_router
from routes.applications import router as applications_router
from routes.billing import router as billing_router
from fastapi import Request

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("bug_replay.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown events."""
    logger.info("Starting BUG REPLAY backend...")
    # Attempt to initialize database indexes
    init_indexes()
    yield
    logger.info("Shutting down BUG REPLAY backend...")


app = FastAPI(
    title="BUG REPLAY Backend API",
    description=(
        "Central Event Pipeline & Bug Capsule storage service for BUG REPLAY.\n\n"
        "Ingests failure signals from development (VS Code Extension) and production (SDK), "
        "enabling seamless replay, AI root-cause analysis, and developer dashboard observability."
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
)

# Configure CORS for developer dashboards
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Bug Capsule routes
app.include_router(capsules_router)
app.include_router(applications_router, prefix="/api/applications")
app.include_router(billing_router)




@app.get(
    "/",
    tags=["General"],
    summary="Root Endpoint",
    description="Returns service status and API version.",
)
def root():
    return {
        "message": "BUG REPLAY Backend is running",
        "version": "1.0.0",
    }


@app.get(
    "/health",
    tags=["General"],
    summary="Health Check",
    description="Pings MongoDB Atlas to verify active database connectivity.",
)
def health_check():
    is_connected = database.check_connection()
    if is_connected:
        return {
            "status": "healthy",
            "mongodb": "connected",
        }
    else:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "unhealthy",
                "mongodb": "disconnected",
            },
        )


if __name__ == "__main__":
    import uvicorn
    from config import HOST, PORT

    uvicorn.run("main:app", host=HOST, port=PORT, reload=True)
