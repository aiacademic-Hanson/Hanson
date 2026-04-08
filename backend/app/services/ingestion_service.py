"""
Knowledge ingestion pipeline:
1. Parse & validate input
2. If URL: extract content via trafilatura
3. Generate embedding
4. AI auto-tag + summarize (Claude)
5. INSERT into knowledge_items
6. [Background] Find semantic neighbors via pgvector, insert knowledge_relations
"""
import structlog
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text, select

from app.models.knowledge_item import KnowledgeItem
from app.models.knowledge_relation import KnowledgeRelation
from app.schemas.knowledge import KnowledgeCreate
from app.services import embedding_service, tagging_service, url_extractor

log = structlog.get_logger()

SIMILARITY_THRESHOLD = 0.70  # minimum cosine similarity to create a relation
MAX_RELATIONS_PER_ITEM = 10


async def ingest_knowledge(db: AsyncSession, data: KnowledgeCreate) -> KnowledgeItem:
    """Main ingestion pipeline. Returns the saved KnowledgeItem."""

    # Step 1: Resolve content
    content = data.content
    source_url = data.source_url
    if data.source_type == "url" and source_url:
        extracted = await url_extractor.extract_url(source_url)
        content = extracted["content"]
        if not data.title:
            data = data.model_copy(update={"title": extracted.get("title", "")})

    # Step 2: Generate embedding
    embedding = await embedding_service.embed_text_async(content[:8000])

    # Step 3: AI tagging + summary
    metadata = await tagging_service.extract_metadata(content, data.title)

    title = data.title or metadata.get("title", content[:60])
    summary = metadata.get("summary", "")
    tags = list(set(data.tags + metadata.get("tags", [])))
    category = data.category or metadata.get("category")
    domain = metadata.get("domain")

    # Step 4: Save to DB
    item = KnowledgeItem(
        title=title[:512],
        content=content,
        summary=summary,
        source_url=source_url,
        source_type=data.source_type,
        category=category,
        domain=domain,
        tags=tags,
        embedding=embedding,
        metadata_={**data.metadata, "key_concepts": metadata.get("key_concepts", [])},
    )
    db.add(item)
    await db.flush()  # get the ID

    log.info("Knowledge item saved", id=str(item.id), title=title)
    return item


async def build_relations_background(db: AsyncSession, item_id: str, embedding: list[float]) -> None:
    """
    Find the top-K semantic neighbors using pgvector and insert knowledge_relations.
    Should be called as a background task after the item is committed.
    """
    try:
        embedding_str = "[" + ",".join(str(x) for x in embedding) + "]"

        result = await db.execute(
            text(f"""
                SELECT id, 1 - (embedding <=> '{embedding_str}'::vector) AS similarity
                FROM knowledge_items
                WHERE id != '{item_id}'
                  AND embedding IS NOT NULL
                  AND 1 - (embedding <=> '{embedding_str}'::vector) > :threshold
                ORDER BY embedding <=> '{embedding_str}'::vector
                LIMIT :limit
            """),
            {"threshold": SIMILARITY_THRESHOLD, "limit": MAX_RELATIONS_PER_ITEM},
        )
        neighbors = result.fetchall()

        for neighbor_id, similarity in neighbors:
            # Insert bidirectional relations
            for src, tgt in [(item_id, str(neighbor_id)), (str(neighbor_id), item_id)]:
                rel = KnowledgeRelation(
                    source_id=src,
                    target_id=tgt,
                    relation_type="semantic_similar",
                    strength=float(similarity),
                )
                db.add(rel)

        await db.commit()
        log.info("Relations built", item_id=item_id, neighbors=len(neighbors))

    except Exception as e:
        log.error("Failed to build relations", item_id=item_id, error=str(e))
        await db.rollback()
