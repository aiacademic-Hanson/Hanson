"""
Associative search using hybrid retrieval:
1. Vector similarity (pgvector ANN cosine search)
2. Full-text search fallback (PostgreSQL tsvector)
3. Graph expansion (1st-degree knowledge_relations neighbors)
4. RRF (Reciprocal Rank Fusion) to merge results

Returns ranked results with connection_path explanation.
"""
from uuid import UUID
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
import structlog

from app.services import embedding_service
from app.schemas.search import SearchResult
from app.schemas.knowledge import KnowledgeItemResponse

log = structlog.get_logger()

TOP_K_VECTOR = 20
TOP_K_FTS = 10
TOP_K_GRAPH = 10
RRF_K = 60


def _rrf_score(rank: int) -> float:
    return 1.0 / (RRF_K + rank)


async def search(db: AsyncSession, query: str, limit: int = 20) -> list[SearchResult]:
    """Perform associative hybrid search and return ranked results."""

    # Step 1: Embed query
    query_embedding = await embedding_service.embed_text_async(query)
    embedding_str = "[" + ",".join(str(x) for x in query_embedding) + "]"

    # Step 2: Vector similarity search
    vector_rows = await db.execute(
        text(f"""
            SELECT id, title, content, summary, source_url, source_type,
                   category, domain, tags, metadata, created_at, updated_at,
                   1 - (embedding <=> '{embedding_str}'::vector) AS score
            FROM knowledge_items
            WHERE embedding IS NOT NULL
            ORDER BY embedding <=> '{embedding_str}'::vector
            LIMIT :limit
        """),
        {"limit": TOP_K_VECTOR},
    )
    vector_results = vector_rows.fetchall()

    # Step 3: Full-text search
    fts_rows = await db.execute(
        text("""
            SELECT id, title, content, summary, source_url, source_type,
                   category, domain, tags, metadata, created_at, updated_at,
                   ts_rank(
                       to_tsvector('english', coalesce(title,'') || ' ' || coalesce(content,'') || ' ' || coalesce(summary,'')),
                       plainto_tsquery('english', :query)
                   ) AS score
            FROM knowledge_items
            WHERE to_tsvector('english', coalesce(title,'') || ' ' || coalesce(content,'') || ' ' || coalesce(summary,''))
                  @@ plainto_tsquery('english', :query)
            ORDER BY score DESC
            LIMIT :limit
        """),
        {"query": query, "limit": TOP_K_FTS},
    )
    fts_results = fts_rows.fetchall()

    # Step 4: Collect candidate IDs for graph expansion
    candidate_ids = [str(row.id) for row in vector_results[:5]]

    graph_results = []
    if candidate_ids:
        id_list = ", ".join(f"'{cid}'" for cid in candidate_ids)
        graph_rows = await db.execute(
            text(f"""
                SELECT ki.id, ki.title, ki.content, ki.summary, ki.source_url, ki.source_type,
                       ki.category, ki.domain, ki.tags, ki.metadata, ki.created_at, ki.updated_at,
                       kr.strength AS score
                FROM knowledge_relations kr
                JOIN knowledge_items ki ON ki.id = kr.target_id
                WHERE kr.source_id IN ({id_list})
                  AND kr.target_id NOT IN ({id_list})
                ORDER BY kr.strength DESC
                LIMIT :limit
            """),
            {"limit": TOP_K_GRAPH},
        )
        graph_results = graph_rows.fetchall()

    # Step 5: RRF fusion
    scores: dict[str, float] = {}
    match_types: dict[str, str] = {}
    raw_scores: dict[str, float] = {}
    row_map: dict[str, any] = {}

    for rank, row in enumerate(vector_results):
        rid = str(row.id)
        scores[rid] = scores.get(rid, 0) + _rrf_score(rank)
        match_types[rid] = "semantic"
        raw_scores[rid] = float(row.score)
        row_map[rid] = row

    for rank, row in enumerate(fts_results):
        rid = str(row.id)
        scores[rid] = scores.get(rid, 0) + _rrf_score(rank)
        if rid not in match_types:
            match_types[rid] = "fulltext"
        if rid not in raw_scores or float(row.score) > raw_scores[rid]:
            raw_scores[rid] = float(row.score)
        row_map[rid] = row

    for rank, row in enumerate(graph_results):
        rid = str(row.id)
        if rid not in row_map:
            scores[rid] = scores.get(rid, 0) + _rrf_score(rank)
            match_types[rid] = "graph"
            raw_scores[rid] = float(row.score)
            row_map[rid] = row

    # Step 6: Sort by fused RRF score
    sorted_ids = sorted(scores, key=lambda x: scores[x], reverse=True)[:limit]

    results = []
    for rid in sorted_ids:
        row = row_map[rid]
        item_resp = _row_to_response(row)
        connection_path = _build_connection_path(match_types[rid], row, query)
        results.append(
            SearchResult(
                item=item_resp,
                score=raw_scores[rid],
                match_type=match_types[rid],
                connection_path=connection_path,
            )
        )

    return results


def _row_to_response(row) -> KnowledgeItemResponse:
    import uuid
    from datetime import datetime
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


def _build_connection_path(match_type: str, row, query: str) -> list[str]:
    """Build a human-readable explanation of why this item was surfaced."""
    paths = {
        "semantic": [f'Query: "{query[:40]}"', "Semantic similarity", row.title],
        "fulltext": [f'Query: "{query[:40]}"', "Keyword match", row.title],
        "graph": [f'Query: "{query[:40]}"', "Related item", row.title],
    }
    return paths.get(match_type, [row.title])
