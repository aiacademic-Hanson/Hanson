"""
AI auto-tagging service - uses Claude to extract tags, category, domain, and summary
from knowledge content. Uses structured JSON output via tool_use.
"""
import json
import structlog
from tenacity import retry, stop_after_attempt, wait_exponential

from app.config import settings

log = structlog.get_logger()

TAGGING_TOOL = {
    "name": "extract_metadata",
    "description": "Extract structured metadata from a piece of knowledge content",
    "input_schema": {
        "type": "object",
        "properties": {
            "title": {
                "type": "string",
                "description": "A concise title (max 80 chars) capturing the main topic",
            },
            "summary": {
                "type": "string",
                "description": "A 2-3 sentence summary of the key insight or information",
            },
            "tags": {
                "type": "array",
                "items": {"type": "string"},
                "description": "5-10 lowercase hyphenated tags (e.g. machine-learning, business-strategy)",
            },
            "category": {
                "type": "string",
                "description": "Primary category (e.g. Technology, Business, Science, Philosophy, Health, Finance, Marketing, Psychology)",
            },
            "domain": {
                "type": "string",
                "description": "Top-level domain: tech | business | science | health | finance | philosophy | education | other",
            },
            "key_concepts": {
                "type": "array",
                "items": {"type": "string"},
                "description": "3-5 core concepts or entities (used for building knowledge connections)",
            },
        },
        "required": ["title", "summary", "tags", "category", "domain", "key_concepts"],
    },
}


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
async def extract_metadata(content: str, provided_title: str = "") -> dict:
    """
    Use Claude to extract tags, category, domain, summary, and title from content.
    Returns a dict with those fields.
    """
    if not settings.anthropic_api_key:
        log.warning("No Anthropic API key - using fallback tagging")
        return _fallback_metadata(content, provided_title)

    import anthropic

    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)

    context_hint = f'The user provided this title: "{provided_title}"\n\n' if provided_title else ""
    truncated = content[:3000]

    message = await client.messages.create(
        model="claude-haiku-4-5-20251001",  # haiku for speed & cost efficiency
        max_tokens=512,
        tools=[TAGGING_TOOL],
        tool_choice={"type": "tool", "name": "extract_metadata"},
        messages=[
            {
                "role": "user",
                "content": (
                    f"{context_hint}Extract structured metadata from the following knowledge content:\n\n"
                    f"{truncated}"
                ),
            }
        ],
    )

    # Extract tool_use result
    for block in message.content:
        if block.type == "tool_use" and block.name == "extract_metadata":
            return block.input

    log.warning("Claude did not return tool_use block, using fallback")
    return _fallback_metadata(content, provided_title)


def _fallback_metadata(content: str, title: str = "") -> dict:
    """Simple fallback when Claude is unavailable."""
    words = content.split()[:100]
    auto_title = title or " ".join(words[:8]) + "..."
    return {
        "title": auto_title[:80],
        "summary": " ".join(words[:50]) + "...",
        "tags": ["untagged"],
        "category": "General",
        "domain": "other",
        "key_concepts": [],
    }
