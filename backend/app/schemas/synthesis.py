from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, Field


class Insight(BaseModel):
    title: str
    description: str
    confidence: float = Field(ge=0.0, le=1.0)


class BusinessOpportunity(BaseModel):
    title: str
    description: str
    revenue_model: str
    target_customer: str
    potential: str  # "low" | "medium" | "high"
    steps: list[str]
    domains: list[str]


class SynthesisRequest(BaseModel):
    query: str = Field(..., min_length=5)
    synthesis_type: str = Field(
        "general",
        description="general | business_opportunity | pattern_analysis | action_plan",
    )
    max_knowledge_items: int = Field(20, ge=5, le=100)


class SynthesisResponse(BaseModel):
    id: UUID
    query: str
    synthesis_type: str
    synthesis_text: str
    insights: list[Insight]
    opportunities: list[BusinessOpportunity]
    knowledge_ids: list[UUID]
    model_used: str
    tokens_used: int | None
    created_at: datetime

    model_config = {"from_attributes": True}
