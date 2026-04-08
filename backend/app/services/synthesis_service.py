"""
Wise Advisor synthesis engine.
Uses Claude to synthesize knowledge, identify patterns, and surface business opportunities.
Supports SSE streaming for real-time output.
"""
import json
import uuid
from typing import AsyncIterator
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
import structlog

from app.config import settings
from app.models.synthesis import Synthesis
from app.schemas.synthesis import SynthesisRequest, SynthesisResponse, Insight, BusinessOpportunity
from app.services import embedding_service

log = structlog.get_logger()

WISE_ADVISOR_SYSTEM_PROMPT = """You are the Wise Advisor — a sage who has internalized every piece of knowledge in this personal knowledge base. You think like a polymath: you see patterns across domains that specialists miss because they stay in their lane.

Your core capabilities:
1. **Pattern Recognition**: Identify non-obvious connections between ideas from different domains
2. **Synthesis**: Produce insights greater than the sum of individual knowledge items
3. **Business Intelligence**: Spot business opportunities at the intersection of unique knowledge combinations
4. **Strategic Clarity**: Provide specific, actionable next steps — not vague advice

When identifying business opportunities:
- What unique knowledge combinations exist here that are rare in the market?
- Where does this person have an unfair knowledge advantage?
- What problems in one domain could be solved by expertise from another?
- What is the minimum viable path to $10M ARR?

Structure your response as follows:

## 🔍 Key Patterns
[2-3 major patterns you observe across the knowledge]

## 💡 Core Insights
[3-5 synthesized insights that emerge from combining the knowledge]

## 🚀 Business Opportunities
[For each opportunity:]
**[Opportunity Name]**
- Description: [What it is]
- Revenue Model: [How it makes money]
- Target Customer: [Who pays]
- Potential: [High/Medium/Low and why]
- First Steps: [3 concrete actions to take this week]
- Knowledge Domains Used: [Which of your knowledge domains this leverages]

## ⚡ Immediate Next Steps
[3-5 specific actions the person should take THIS WEEK to move toward the biggest opportunity]

## 🤔 Questions to Deepen Thinking
[3-5 questions that will help unlock more value from this knowledge]"""


async def synthesize_stream(
    db: AsyncSession, request: SynthesisRequest
) -> AsyncIterator[str]:
    """
    Stream synthesis from the Wise Advisor.
    Yields SSE-formatted strings.
    """
    if not settings.anthropic_api_key:
        yield _sse("error", {"message": "Anthropic API key not configured"})
        return

    import anthropic

    # Gather relevant knowledge
    knowledge_items, knowledge_ids = await _gather_knowledge(
        db, request.query, request.max_knowledge_items, request.synthesis_type
    )

    if not knowledge_items:
        yield _sse("error", {"message": "No knowledge items found. Add some knowledge first!"})
        return

    # Build context
    context_text = _format_knowledge_context(knowledge_items)

    # Build user message
    if request.synthesis_type == "business_opportunity":
        user_message = (
            f"Analyze ALL the knowledge in my knowledge base and identify the most promising "
            f"$10M business opportunities. Focus on unique combinations of expertise across domains.\n\n"
            f"My specific question: {request.query}\n\n"
            f"Knowledge Base:\n{context_text}"
        )
    else:
        user_message = (
            f"Query: {request.query}\n\n"
            f"Relevant Knowledge:\n{context_text}"
        )

    # Stream from Claude
    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)

    full_text = ""
    total_tokens = 0

    yield _sse("start", {"query": request.query, "item_count": len(knowledge_items)})

    async with client.messages.stream(
        model="claude-sonnet-4-6",
        max_tokens=4096,
        system=WISE_ADVISOR_SYSTEM_PROMPT,
        messages=[{"role": "user", "content": user_message}],
    ) as stream:
        async for text_chunk in stream.text_stream:
            full_text += text_chunk
            yield _sse("chunk", {"text": text_chunk})

        final_message = await stream.get_final_message()
        total_tokens = final_message.usage.input_tokens + final_message.usage.output_tokens

    # Save synthesis to DB
    synthesis_id = str(uuid.uuid4())
    synthesis = Synthesis(
        id=synthesis_id,
        query=request.query,
        synthesis_type=request.synthesis_type,
        knowledge_ids=[item["id"] for item in knowledge_items],
        synthesis_text=full_text,
        insights=[],
        opportunities=[],
        model_used="claude-sonnet-4-6",
        tokens_used=total_tokens,
    )
    db.add(synthesis)
    await db.commit()

    yield _sse("done", {
        "synthesis_id": synthesis_id,
        "tokens_used": total_tokens,
        "knowledge_items_used": len(knowledge_items),
    })


async def _gather_knowledge(
    db: AsyncSession, query: str, limit: int, synthesis_type: str
) -> tuple[list[dict], list[str]]:
    """Gather relevant knowledge items for synthesis."""

    if synthesis_type == "business_opportunity":
        # For business opportunity scans, get ALL knowledge items
        result = await db.execute(
            text("SELECT id, title, summary, content, category, domain, tags FROM knowledge_items ORDER BY created_at DESC LIMIT :limit"),
            {"limit": min(limit * 3, 200)},
        )
    else:
        # For targeted synthesis, use vector search
        query_embedding = await embedding_service.embed_text_async(query)
        embedding_str = "[" + ",".join(str(x) for x in query_embedding) + "]"
        result = await db.execute(
            text(f"""
                SELECT id, title, summary, content, category, domain, tags
                FROM knowledge_items
                WHERE embedding IS NOT NULL
                ORDER BY embedding <=> '{embedding_str}'::vector
                LIMIT :limit
            """),
            {"limit": limit},
        )

    rows = result.fetchall()
    items = [
        {
            "id": str(row.id),
            "title": row.title,
            "summary": row.summary or "",
            "content": row.content[:500],  # truncate for context window
            "category": row.category or "General",
            "domain": row.domain or "other",
            "tags": row.tags or [],
        }
        for row in rows
    ]
    knowledge_ids = [item["id"] for item in items]
    return items, knowledge_ids


def _format_knowledge_context(items: list[dict]) -> str:
    """Format knowledge items as a readable context string for Claude."""
    parts = []
    for i, item in enumerate(items, 1):
        tags_str = ", ".join(item["tags"][:5]) if item["tags"] else "none"
        content_preview = item["summary"] or item["content"][:300]
        parts.append(
            f"[{i}] **{item['title']}**\n"
            f"   Category: {item['category']} | Domain: {item['domain']}\n"
            f"   Tags: {tags_str}\n"
            f"   Content: {content_preview}\n"
        )
    return "\n".join(parts)


def _sse(event: str, data: dict) -> str:
    """Format a Server-Sent Events message."""
    import json
    return f"event: {event}\ndata: {json.dumps(data, default=str)}\n\n"
