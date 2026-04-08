from uuid import UUID
from pydantic import BaseModel, Field

from app.schemas.knowledge import KnowledgeItemResponse


class SearchResult(BaseModel):
    item: KnowledgeItemResponse
    score: float
    match_type: str  # "semantic" | "fulltext" | "graph"
    connection_path: list[str] = Field(default_factory=list)


class SearchResponse(BaseModel):
    query: str
    results: list[SearchResult]
    total: int
