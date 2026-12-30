import re
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, Response, UploadFile
from sqlalchemy.orm import Session

from app.auth import get_optional_user
from app.config import Settings, get_settings
from app.database import get_db
from app.models import SummaryRecord, User
from app.schemas import (
    ExportRequest,
    SummaryLength,
    SummaryResponse,
    TextSummarizeRequest,
    UrlSummarizeRequest,
    YouTubeSummarizeRequest,
)
from app.services.export_service import build_pdf_export, build_txt_export
from app.services.gemini_service import (
    GeminiServiceError,
    compute_word_and_reading_stats,
    summarize_with_gemini,
    summarize_youtube_url_with_gemini,
)
from app.services.pdf_service import PdfExtractionError, extract_pdf_content
from app.services.web_service import WebExtractionError, extract_webpage_content
from app.services.youtube_service import YouTubeExtractionError, extract_youtube_content

router = APIRouter(prefix="/api/summarize", tags=["Summarization"])


def _safe_filename(title: str | None, ext: str) -> str:
    base = re.sub(r"[^A-Za-z0-9_-]+", "-", (title or "smartsummarizer-summary").strip()).strip("-")
    base = (base[:60] or "smartsummarizer-summary").lower()
    return f"{base}.{ext}"


def _serialize_record(record: SummaryRecord) -> SummaryResponse:
    orig_words = record.original_word_count or 0
    sum_words = record.summary_word_count or 0
    saved_pct = min(99, max(0, round((1 - (sum_words / orig_words)) * 100))) if orig_words > sum_words > 0 else 0
    return SummaryResponse(
        id=record.id,
        source_type=record.source_type,  # type: ignore[arg-type]
        source_label=record.source_label,
        title=record.title,
        summary_length=record.summary_length,  # type: ignore[arg-type]
        summary=record.summary,
        important_points=record.important_points or [],
        key_takeaways=record.key_takeaways or [],
        keywords=record.keywords or [],
        timestamps=record.timestamps or [],
        sections=record.sections or [],
        definitions=record.definitions or [],
        original_word_count=orig_words,
        summary_word_count=sum_words,
        reading_time_minutes=record.reading_time_minutes or 1,
        original_reading_time_minutes=record.original_reading_time_minutes or 1,
        time_saved_percent=saved_pct,
        model_used=record.model_used,
        created_at=record.created_at,
    )


def _persist_summary(
    db: Session,
    user: Optional[User],
    client_id: Optional[str],
    source_type: str,
    source_label: Optional[str],
    length: SummaryLength,
    ai_result,
    stats: dict,
    model_used: str,
) -> SummaryRecord:
    clean_client_id = (client_id or "").strip()[:64] or None
    record = SummaryRecord(
        user_id=user.id if user else None,
        client_id=None if user else clean_client_id,
        source_type=source_type,
        source_label=source_label,
        title=ai_result.title,
        summary_length=length,
        summary=ai_result.summary,
        important_points=ai_result.important_points,
        key_takeaways=ai_result.key_takeaways,
        keywords=ai_result.keywords,
        timestamps=[t.model_dump() for t in ai_result.timestamps],
        sections=[s.model_dump() for s in ai_result.sections],
        definitions=[d.model_dump() for d in ai_result.definitions],
        original_word_count=stats["original_word_count"],
        summary_word_count=stats["summary_word_count"],
        reading_time_minutes=stats["reading_time_minutes"],
        original_reading_time_minutes=stats["original_reading_time_minutes"],
        model_used=model_used,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.post("/youtube", response_model=SummaryResponse)
def summarize_youtube(
    payload: YouTubeSummarizeRequest,
    x_client_id: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    try:
        extracted = extract_youtube_content(payload.url, max_chars=settings.max_text_chars)
    except YouTubeExtractionError as exc:
        # Tier 2 fallback: when cloud IP is blocked from scraping captions or a video
        # lacks captions, summarize the public YouTube URL natively via Gemini.
        if exc.fallback_eligible and exc.canonical_url and settings.gemini_configured:
            try:
                ai_result, model_used = summarize_youtube_url_with_gemini(
                    settings=settings,
                    canonical_url=exc.canonical_url,
                    length=payload.length,
                    title_hint=exc.title,
                )
            except GeminiServiceError as gem_exc:
                raise HTTPException(status_code=gem_exc.status_code, detail=gem_exc.message) from gem_exc

            stats = compute_word_and_reading_stats("", ai_result.summary)
            record = _persist_summary(
                db, user, x_client_id, "youtube", exc.canonical_url, payload.length, ai_result, stats, model_used
            )
            return _serialize_record(record)
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    try:
        ai_result, model_used = summarize_with_gemini(
            settings=settings,
            source_type="youtube",
            content=extracted.timestamped_transcript,
            length=payload.length,
            title_hint=extracted.title,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    stats = compute_word_and_reading_stats(extracted.transcript_text, ai_result.summary)
    record = _persist_summary(
        db, user, x_client_id, "youtube", extracted.canonical_url, payload.length, ai_result, stats, model_used
    )
    return _serialize_record(record)


@router.post("/url", response_model=SummaryResponse)
def summarize_url(
    payload: UrlSummarizeRequest,
    x_client_id: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    try:
        extracted = extract_webpage_content(
            payload.url,
            timeout_seconds=settings.max_url_fetch_seconds,
            max_chars=settings.max_text_chars,
        )
    except WebExtractionError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    try:
        ai_result, model_used = summarize_with_gemini(
            settings=settings,
            source_type="url",
            content=extracted.content,
            length=payload.length,
            title_hint=extracted.title,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    stats = compute_word_and_reading_stats(extracted.content, ai_result.summary)
    record = _persist_summary(
        db, user, x_client_id, "url", extracted.url, payload.length, ai_result, stats, model_used
    )
    return _serialize_record(record)


@router.post("/text", response_model=SummaryResponse)
def summarize_text(
    payload: TextSummarizeRequest,
    x_client_id: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    text = payload.text[: settings.max_text_chars]
    try:
        ai_result, model_used = summarize_with_gemini(
            settings=settings,
            source_type="text",
            content=text,
            length=payload.length,
            title_hint=payload.title,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    stats = compute_word_and_reading_stats(text, ai_result.summary)
    record = _persist_summary(
        db, user, x_client_id, "text", None, payload.length, ai_result, stats, model_used
    )
    return _serialize_record(record)


@router.post("/pdf", response_model=SummaryResponse)
async def summarize_pdf(
    file: UploadFile = File(...),
    length: SummaryLength = Form("medium"),
    x_client_id: Optional[str] = Header(default=None),
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    filename = file.filename or "document.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files (.pdf) are supported.")

    max_bytes = settings.max_pdf_size_mb * 1024 * 1024 + 1024
    file_bytes = await file.read(max_bytes)

    try:
        extracted = extract_pdf_content(
            file_bytes=file_bytes,
            filename=filename,
            max_size_mb=settings.max_pdf_size_mb,
            max_pages=settings.max_pdf_pages,
            max_chars=settings.max_text_chars,
        )
    except PdfExtractionError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    try:
        ai_result, model_used = summarize_with_gemini(
            settings=settings,
            source_type="pdf",
            content=extracted.content,
            length=length,
            title_hint=extracted.title,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    stats = compute_word_and_reading_stats(extracted.content, ai_result.summary)
    label = f"{filename} ({extracted.page_count} page{'s' if extracted.page_count != 1 else ''})"
    record = _persist_summary(
        db, user, x_client_id, "pdf", label, length, ai_result, stats, model_used
    )
    return _serialize_record(record)


@router.post("/export/txt")
def export_summary_txt(payload: ExportRequest):
    txt_bytes = build_txt_export(payload)
    filename = _safe_filename(payload.title, "txt")
    return Response(
        content=txt_bytes,
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/export/pdf")
def export_summary_pdf(payload: ExportRequest):
    pdf_bytes = build_pdf_export(payload)
    filename = _safe_filename(payload.title, "pdf")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
