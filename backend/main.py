"""ReconcileZA Backend - Main Application"""
from nexios import NexiosApp, MakeConfig  # type: ignore[import]
from nexios.http import Request, Response  # type: ignore[import]
from nexios.websockets import Channel  # type: ignore[import]
import os

from .db import settings, init_db, close_db
from .middleware.auth import auth_middleware
from .middleware.audit import AuditMiddleware
from .websocket.service import websocket_handler

# Import routers
from .routers.auth import router as auth_router
from .routers.company import router as company_router
from .routers.customer import router as customer_router
from .routers.invoice import router as invoice_router
from .routers.transaction import router as transaction_router
from .routers.review import router as review_router
from .routers.report import router as report_router


# Create configuration
config = MakeConfig({
    "debug": settings.DEBUG,
    "cors_enabled": True,
    "cors_origins": os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
    "allowed_hosts": os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1").split(","),
})

# Create application
app = NexiosApp(
    config=config,
    title="ReconcileZA API",
    version="1.0.0",
    description="South African SME payment reconciliation API",
)

# Add middleware
app.add_middleware(auth_middleware)
app.add_middleware(AuditMiddleware)


# Register routers
app.mount("/api/v1/auth", auth_router)
app.mount("/api/v1", company_router)
app.mount("/api/v1", customer_router)
app.mount("/api/v1", invoice_router)
app.mount("/api/v1", transaction_router)
app.mount("/api/v1", review_router)
app.mount("/api/v1", report_router)


# WebSocket route
@app.ws_route("/ws")
async def websocket_endpoint(websocket, request: Request):
    """WebSocket endpoint for real-time updates."""
    # Get company ID from token
    from .services.auth import verify_token
    
    token = request.query_params.get('token', '')
    payload = verify_token(token, "access")
    
    if not payload:
        await websocket.close(code=4001, reason="Invalid token")
        return
    
    company_id = payload.company_id
    await websocket_handler(websocket, company_id)


# Health check
@app.get("/health")
async def health_check(request: Request, response: Response):
    """Health check endpoint."""
    return response.json({
        "status": "healthy",
        "service": "reconcileza-api",
        "version": "1.0.0"
    })


# Root endpoint
@app.get("/")
async def root(request: Request, response: Response):
    """Root endpoint."""
    return response.json({
        "name": "ReconcileZA API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health"
    })


# Lifecycle events
@app.on_event("startup")
async def startup_event():
    """Application startup handler."""
    print("Starting ReconcileZA API...")
    await init_db()
    print("Database initialized")


@app.on_event("shutdown")
async def shutdown_event():
    """Application shutdown handler."""
    print("Shutting down ReconcileZA API...")
    await close_db()


# Run with uvicorn
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.DEBUG,
    )
