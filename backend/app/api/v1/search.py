from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.search import SearchResponse
from app.services import search_service

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=SearchResponse)
async def associative_search(
    q: str = Query(..., min_length=2, description="Search query"),
    limit: int = Query(20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    """
    Associative search using hybrid vector + full-text + graph expansion.
    Returns semantically related results even without exact keyword matches.
    """
    results = await search_service.search(db, q, limit)
    return SearchResponse(query=q, results=results, total=len(results))
