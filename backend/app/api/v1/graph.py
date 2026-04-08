from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.graph import GraphResponse
from app.services import graph_service

router = APIRouter(prefix="/graph", tags=["graph"])


@router.get("", response_model=GraphResponse)
async def get_knowledge_graph(db: AsyncSession = Depends(get_db)):
    """
    Return the full knowledge graph for visualization.
    Nodes = knowledge items, edges = semantic/explicit relations.
    Node size reflects degree centrality (how well-connected an idea is).
    """
    return await graph_service.get_graph_response(db)
