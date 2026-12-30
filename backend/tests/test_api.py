import io
import os
from unittest.mock import patch

import pymupdf
import pytest
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = "sqlite:///./test_smartsummarizer.db"
os.environ["GEMINI_API_KEY"] = ""
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-automated-tests-only-12345"

from app.config import get_settings  # noqa: E402
from app.database import Base, engine, init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.schemas import DefinitionItem, SectionSummaryItem, TimestampItem  # noqa: E402
from app.services.gemini_service import (  # noqa: E402
    FALLBACK_GEMINI_MODELS,
    GeminiStructuredSummary,
    _candidate_models,
)
from app.services.pdf_service import PdfExtractionError, extract_pdf_content  # noqa: E402
from app.services.web_service import WebExtractionError, extract_text_from_html, validate_public_url  # noqa: E402
from app.services.youtube_service import YouTubeExtractionError, extract_video_id, format_timestamp  # noqa: E402


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(bind=engine)
    init_db()
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client():
    get_settings.cache_clear()
    with TestClient(app) as c:
        yield c


def _make_sample_pdf(text: str = "Chapter 1: Artificial Intelligence\nAI systems learn patterns from data to make accurate predictions and simplify complex workflows.") -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Introduction to Modern AI", fontsize=20)
    page.insert_text((72, 110), text, fontsize=11)
    page.insert_text((72, 160), "Chapter 2: Practical Applications", fontsize=18)
    page.insert_text((72, 190), "Summarization tools help readers extract important points and definitions quickly without losing meaning.", fontsize=11)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def _mock_summary(title: str = "Mocked AI Summary") -> tuple[GeminiStructuredSummary, str]:
    return (
        GeminiStructuredSummary(
            title=title,
            summary="First concise paragraph summarizing the key content.\n\nSecond paragraph explaining the main outcome in simple English.",
            important_points=["Point one from source", "Point two from source", "Point three from source"],
            key_takeaways=["Key takeaway A", "Key takeaway B"],
            keywords=["AI", "Summarization", "Productivity", "NLP"],
            timestamps=[TimestampItem(time="00:30", seconds=30, topic="Overview of the topic")],
            sections=[SectionSummaryItem(heading="Introduction", summary="Covers fundamentals.", key_points=["Clear goal"])],
            definitions=[DefinitionItem(term="NLP", definition="Natural Language Processing enables computers to understand human text.")],
        ),
        "gemini-2.5-flash",
    )


def test_health_endpoint(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["gemini_configured"] is False
    assert data["database_dialect"] == "sqlite"


def test_cors_origin_configuration_always_includes_deployed_frontend():
    get_settings.cache_clear()
    settings = get_settings()
    settings.cors_origins = "https://example.com"

    assert "https://example.com" in settings.cors_origin_list
    assert "https://smart-summarizer-inky.vercel.app" in settings.cors_origin_list


def test_gemini_model_candidates_use_stable_model_names():
    candidates = _candidate_models("gemini-2.5-flash-lite")

    assert candidates[0] == "gemini-2.5-flash-lite"
    assert len(candidates) == len(set(candidates))
    assert set(FALLBACK_GEMINI_MODELS).issubset(set(candidates))
    assert all(not model.startswith("gemini-3.") for model in candidates)


def test_youtube_url_parsing():
    assert extract_video_id("https://www.youtube.com/watch?v=dQw4w9WgXcQ") == "dQw4w9WgXcQ"
    assert extract_video_id("https://youtu.be/dQw4w9WgXcQ?t=42") == "dQw4w9WgXcQ"
    assert extract_video_id("https://www.youtube.com/shorts/dQw4w9WgXcQ") == "dQw4w9WgXcQ"
    assert extract_video_id("https://www.youtube.com/embed/dQw4w9WgXcQ") == "dQw4w9WgXcQ"
    assert format_timestamp(125) == "02:05"
    assert format_timestamp(3723) == "1:02:03"
    with pytest.raises(YouTubeExtractionError):
        extract_video_id("https://example.com/not-youtube")


def test_ssrf_protection():
    for bad in ("http://127.0.0.1/admin", "http://localhost:8000", "http://169.254.169.254/latest", "http://10.0.0.5", "ftp://example.com"):
        with pytest.raises(WebExtractionError):
            validate_public_url(bad)


def test_html_main_content_extraction():
    html = """
    <html>
      <head><title>Understanding FastAPI</title></head>
      <body>
        <nav><a href="/">Home</a><a href="/pricing">Pricing</a></nav>
        <div class="advertisement">BUY NOW HUGE SALE</div>
        <article>
          <h1>Understanding FastAPI</h1>
          <p>FastAPI is a modern, fast web framework for building APIs with Python based on standard Python type hints and automatic OpenAPI documentation.</p>
          <p>It offers high performance comparable to NodeJS and Go while reducing developer bugs through strict validation powered by Pydantic.</p>
        </article>
        <footer>Copyright 2026</footer>
      </body>
    </html>
    """
    result = extract_text_from_html(html, "https://example.com/fastapi")
    assert result.title == "Understanding FastAPI"
    assert "FastAPI is a modern" in result.content
    assert "BUY NOW HUGE SALE" not in result.content
    assert "Copyright 2026" not in result.content


def test_pdf_extraction_and_validation():
    pdf_bytes = _make_sample_pdf()
    extracted = extract_pdf_content(pdf_bytes, "ai_guide.pdf")
    assert extracted.page_count == 1
    assert "Artificial Intelligence" in extracted.content

    with pytest.raises(PdfExtractionError):
        extract_pdf_content(b"not a real pdf", "fake.pdf")


def test_text_summarize_requires_gemini_key(client: TestClient):
    res = client.post(
        "/api/summarize/text",
        json={"text": "This is a sufficiently long piece of sample text used to verify missing key error handling.", "length": "short"},
    )
    assert res.status_code == 503
    assert "GEMINI_API_KEY" in res.json()["detail"]


def test_text_summarize_validation_rejects_short_input(client: TestClient):
    res = client.post("/api/summarize/text", json={"text": "Too short", "length": "short"})
    assert res.status_code == 422


def test_auth_history_and_pdf_export_flow(client: TestClient):
    # Register
    reg = client.post(
        "/api/auth/register",
        json={"name": "Jane Doe", "email": "jane@example.com", "password": "strongpassword123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Verify /me
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "jane@example.com"

    # Duplicate email returns 409
    dup = client.post(
        "/api/auth/register",
        json={"name": "Jane Two", "email": "jane@example.com", "password": "strongpassword123"},
    )
    assert dup.status_code == 409

    # Login
    login = client.post(
        "/api/auth/login",
        json={"email": "jane@example.com", "password": "strongpassword123"},
    )
    assert login.status_code == 200

    # Mock Gemini only to test route -> DB -> history -> export plumbing
    with patch("app.routers.summarize.summarize_with_gemini", return_value=_mock_summary("Text Summary Test")):
        sum_res = client.post(
            "/api/summarize/text",
            headers=headers,
            json={"text": "Artificial intelligence helps summarize documents accurately and quickly for teams around the world.", "length": "medium"},
        )
    assert sum_res.status_code == 200
    summary = sum_res.json()
    assert summary["title"] == "Text Summary Test"
    assert len(summary["important_points"]) == 3

    # History lists saved summary
    hist = client.get("/api/history", headers=headers)
    assert hist.status_code == 200
    assert hist.json()["total"] == 1
    assert hist.json()["items"][0]["id"] == summary["id"]

    # Export TXT
    txt_res = client.post("/api/summarize/export/txt", json=summary)
    assert txt_res.status_code == 200
    assert b"Text Summary Test" in txt_res.content

    # Export PDF
    pdf_res = client.post("/api/summarize/export/pdf", json=summary)
    assert pdf_res.status_code == 200
    assert pdf_res.content.startswith(b"%PDF-")

    # PDF upload endpoint with mocked Gemini
    sample_pdf = _make_sample_pdf()
    with patch("app.routers.summarize.summarize_with_gemini", return_value=_mock_summary("PDF Summary Test")):
        up_res = client.post(
            "/api/summarize/pdf",
            headers=headers,
            files={"file": ("ai_guide.pdf", io.BytesIO(sample_pdf), "application/pdf")},
            data={"length": "detailed"},
        )
    assert up_res.status_code == 200
    assert up_res.json()["source_type"] == "pdf"
    assert len(up_res.json()["sections"]) == 1
    assert len(up_res.json()["definitions"]) == 1

    # Delete item
    del_res = client.delete(f"/api/history/{summary['id']}", headers=headers)
    assert del_res.status_code == 204
    hist_after = client.get("/api/history", headers=headers)
    assert hist_after.json()["total"] == 1
