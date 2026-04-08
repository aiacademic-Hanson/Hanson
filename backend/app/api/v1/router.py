from fastapi import APIRouter
from app.api.v1 import knowledge, search, graph, synthesis

router = APIRouter(prefix="/api/v1")

router.include_router(knowledge.router)
router.include_router(search.router)
router.include_router(graph.router)
router.include_router(synthesis.router)
