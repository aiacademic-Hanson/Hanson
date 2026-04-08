from uuid import UUID
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text, select, func

from app.db.session import get_db
from app.models.knowledge_item import KnowledgeItem
from app.schemas.knowledge import (
    KnowledgeCreate,
    KnowledgeBulkCreate,
    KnowledgeItemResponse,
    KnowledgeListResponse,
    KnowledgeUpdate,
)
from app.services import ingestion_service

router = APIRouter(prefix="/knowledge", tags=["knowledge"])


@router.post("", response_model=KnowledgeItemResponse, status_code=201)
async def add_knowledge(
    body: KnowledgeCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Add a new knowledge item. Runs embedding + AI tagging synchronously, builds relations in background."""
    item = await ingestion_service.ingest_knowledge(db, body)
    await db.commit()
    await db.refresh(item)

    # Build semantic relations in background (non-blocking)
    if item.embedding:
        from app.db.session import AsyncSessionLocal
        async def _bg():
            async with AsyncSessionLocal() as bg_db:
                await ingestion_service.build_relations_background(bg_db, str(item.id), item.embedding)
        background_tasks.add_task(_bg)

    return KnowledgeItemResponse.from_orm_item(item)


@router.post("/bulk", status_code=201)
async def bulk_add_knowledge(
    body: KnowledgeBulkCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Bulk import knowledge items. Returns list of created item IDs."""
    import asyncio

    results = []
    for knowledge_data in body.items:
        item = await ingestion_service.ingest_knowledge(db, knowledge_data)
        await db.flush()
        results.append(str(item.id))

    await db.commit()
    return {"created": results, "count": len(results)}


@router.get("", response_model=KnowledgeListResponse)
async def list_knowledge(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    category: str | None = None,
    domain: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    """List knowledge items with pagination and optional filtering."""
    offset = (page - 1) * page_size

    filters = []
    params: dict = {"limit": page_size, "offset": offset}

    if category:
        filters.append("category = :category")
        params["category"] = category
    if domain:
        filters.append("domain = :domain")
        params["domain"] = domain

    where_clause = ("WHERE " + " AND ".join(filters)) if filters else ""

    count_result = await db.execute(
        text(f"SELECT COUNT(*) FROM knowledge_items {where_clause}"), params
    )
    total = count_result.scalar()

    rows_result = await db.execute(
        text(f"""
            SELECT id, title, content, summary, source_url, source_type,
                   category, domain, tags, metadata, created_at, updated_at
            FROM knowledge_items
            {where_clause}
            ORDER BY created_at DESC
            LIMIT :limit OFFSET :offset
        """),
        params,
    )
    rows = rows_result.fetchall()

    items = [
        KnowledgeItemResponse(
            id=row.id,
            title=row.title,
            content=row.content,
            summary=row.summary,
            source_url=row.source_url,
            source_type=row.source_type,
            category=row.category,
            domain=row.domain,
            tags=row.tags or [],
            metadata=row.metadata or {},
            created_at=row.created_at,
            updated_at=row.updated_at,
        )
        for row in rows
    ]

    return KnowledgeListResponse(items=items, total=total, page=page, page_size=page_size)


@router.get("/{item_id}", response_model=KnowledgeItemResponse)
async def get_knowledge(item_id: UUID, db: AsyncSession = Depends(get_db)):
    """Get a single knowledge item by ID."""
    result = await db.execute(
        text("""
            SELECT id, title, content, summary, source_url, source_type,
                   category, domain, tags, metadata, created_at, updated_at
            FROM knowledge_items WHERE id = :id
        """),
        {"id": str(item_id)},
    )
    row = result.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Knowledge item not found")

    return KnowledgeItemResponse(
        id=row.id,
        title=row.title,
        content=row.content,
        summary=row.summary,
        source_url=row.source_url,
        source_type=row.source_type,
        category=row.category,
        domain=row.domain,
        tags=row.tags or [],
        metadata=row.metadata or {},
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


@router.get("/{item_id}/related")
async def get_related(
    item_id: UUID,
    limit: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    """Get related knowledge items via the knowledge graph."""
    from app.services import graph_service
    related = await graph_service.get_related_items(db, str(item_id), limit)
    return {"item_id": str(item_id), "related": related}


@router.delete("/{item_id}", status_code=204)
async def delete_knowledge(item_id: UUID, db: AsyncSession = Depends(get_db)):
    """Delete a knowledge item and its relations."""
    result = await db.execute(
        text("DELETE FROM knowledge_items WHERE id = :id"), {"id": str(item_id)}
    )
    if result.rowcount == 0:
        raise HTTPException(status_code=404, detail="Knowledge item not found")
    await db.commit()
