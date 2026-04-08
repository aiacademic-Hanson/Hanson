from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field, HttpUrl


class KnowledgeCreate(BaseModel):
    title: str = Field("", description="Optional title; auto-generated from content if empty")
    content: str = Field(..., min_length=10, description="The knowledge text")
    source_url: str | None = Field(None, description="Source URL if applicable")
    source_type: str = Field("text", description="text | url | idea | document")
    category: str | None = None
    tags: list[str] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)


class KnowledgeUpdate(BaseModel):
    title: str | None = None
    content: str | None = None
    category: str | None = None
    tags: list[str] | None = None
    metadata: dict[str, Any] | None = None


class KnowledgeItemResponse(BaseModel):
    id: UUID
    title: str
    content: str
    summary: str | None
    source_url: str | None
    source_type: str
    category: str | None
    domain: str | None
    tags: list[str]
    metadata: dict[str, Any]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_orm_item(cls, item: Any) -> "KnowledgeItemResponse":
        return cls(
            id=item.id,
            title=item.title,
            content=item.content,
            summary=item.summary,
            source_url=item.source_url,
            source_type=item.source_type,
            category=item.category,
            domain=item.domain,
            tags=item.tags or [],
            metadata=item.metadata_ or {},
            created_at=item.created_at,
            updated_at=item.updated_at,
        )


class KnowledgeBulkCreate(BaseModel):
    items: list[KnowledgeCreate] = Field(..., min_length=1, max_length=100)


class KnowledgeListResponse(BaseModel):
    items: list[KnowledgeItemResponse]
    total: int
    page: int
    page_size: int
