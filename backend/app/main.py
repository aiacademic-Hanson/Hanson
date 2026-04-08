from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import router
from app.services import embedding_service

log = structlog.get_logger()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: pre-load embedding model to avoid cold start on first request."""
    log.info("Starting Hanson KMS backend")
    try:
        # Warm up the embedding model in a thread
        import asyncio
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(None, embedding_service._load_model)
        log.info("Embedding model ready")
    except Exception as e:
        log.warning("Could not pre-load embedding model", error=str(e))
    yield
    log.info("Shutting down Hanson KMS backend")


app = FastAPI(
    title="Hanson Knowledge Management System",
    description="Second Brain API - organize, search, and synthesize your knowledge",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "hanson-kms"}


@app.get("/")
async def root():
    return {
        "name": "Hanson Knowledge Management System",
        "version": "0.1.0",
        "docs": "/docs",
        "health": "/health",
    }
