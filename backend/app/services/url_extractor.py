"""
URL content extractor - fetches and parses web pages into clean text.
Uses trafilatura for article extraction (better than BeautifulSoup for articles).
"""
import httpx
import trafilatura
import structlog

log = structlog.get_logger()

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (compatible; HansonKMS/1.0; +https://github.com/aiacademic-Hanson/Hanson)"
    )
}


async def extract_url(url: str) -> dict:
    """
    Fetch a URL and extract its main text content.
    Returns dict with title, content, and metadata.
    """
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=30.0, headers=HEADERS) as client:
            response = await client.get(url)
            response.raise_for_status()
            html = response.text

        # trafilatura extracts main article content
        result = trafilatura.extract(
            html,
            include_comments=False,
            include_tables=True,
            output_format="txt",
            with_metadata=True,
        )

        if result is None:
            # Fallback: extract all text via BeautifulSoup
            from bs4 import BeautifulSoup
            soup = BeautifulSoup(html, "html.parser")
            for tag in soup(["script", "style", "nav", "footer"]):
                tag.decompose()
            result = soup.get_text(separator="\n", strip=True)
            title = soup.title.string if soup.title else url
            return {"title": title, "content": result[:10000], "source_url": url}

        # trafilatura result can be a string or object depending on with_metadata
        if isinstance(result, str):
            return {"title": url, "content": result[:10000], "source_url": url}

        return {"title": url, "content": str(result)[:10000], "source_url": url}

    except Exception as e:
        log.warning("URL extraction failed", url=url, error=str(e))
        return {"title": url, "content": f"[Failed to extract content from {url}: {e}]", "source_url": url}
