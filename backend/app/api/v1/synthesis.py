from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.synthesis import SynthesisRequest
from app.services import synthesis_service

router = APIRouter(prefix="/synthesis", tags=["synthesis"])


@router.post("")
async def synthesize(
    body: SynthesisRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Wise Advisor synthesis endpoint. Streams SSE response.

    synthesis_type options:
    - general: Answer a specific question by synthesizing relevant knowledge
    - business_opportunity: Scan all knowledge to identify $10M business opportunities
    - pattern_analysis: Find patterns and connections across all knowledge
    - action_plan: Generate a specific action plan from relevant knowledge
    """
    return StreamingResponse(
        synthesis_service.synthesize_stream(db, body),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.get("/history")
async def get_synthesis_history(
    db: AsyncSession = Depends(get_db),
    limit: int = 20,
):
    """Get recent synthesis sessions."""
    from sqlalchemy import text
    result = await db.execute(
        text("""
            SELECT id, query, synthesis_type, model_used, tokens_used, created_at
            FROM syntheses
            ORDER BY created_at DESC
            LIMIT :limit
        """),
        {"limit": limit},
    )
    rows = result.fetchall()
    return {
        "history": [
            {
                "id": str(row.id),
                "query": row.query,
                "synthesis_type": row.synthesis_type,
                "model_used": row.model_used,
                "tokens_used": row.tokens_used,
                "created_at": row.created_at.isoformat(),
            }
            for row in rows
        ]
    }
