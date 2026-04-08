"""
Embedding service - wraps sentence-transformers for local vector generation.
Loads the model once at startup and keeps it in memory.
"""
import asyncio
from functools import lru_cache
from typing import Any

import structlog

from app.config import settings

log = structlog.get_logger()

_model: Any = None


def _load_model() -> Any:
    global _model
    if _model is None:
        log.info("Loading embedding model", model=settings.embedding_model)
        from sentence_transformers import SentenceTransformer
        _model = SentenceTransformer(settings.embedding_model)
        log.info("Embedding model loaded")
    return _model


def embed_text(text: str) -> list[float]:
    """Synchronous embedding - call from thread pool for async contexts."""
    model = _load_model()
    embedding = model.encode(text, normalize_embeddings=True)
    return embedding.tolist()


async def embed_text_async(text: str) -> list[float]:
    """Async wrapper - runs embedding in a thread pool to avoid blocking."""
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, embed_text, text)


async def embed_texts_async(texts: list[str]) -> list[list[float]]:
    """Batch embed multiple texts."""
    loop = asyncio.get_event_loop()

    def _batch_encode(texts: list[str]) -> list[list[float]]:
        model = _load_model()
        embeddings = model.encode(texts, normalize_embeddings=True, batch_size=32)
        return [e.tolist() for e in embeddings]

    return await loop.run_in_executor(None, _batch_encode, texts)
