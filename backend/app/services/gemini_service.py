import json
import re
import time
from typing import List, Optional

from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.config import Settings
from app.schemas import DefinitionItem, SectionSummaryItem, SourceType, SummaryLength, TimestampItem


class GeminiServiceError(Exception):
    """Raised when Gemini API is unconfigured or fails to generate a summary."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class GeminiStructuredSummary(BaseModel):
    title: str = Field(..., description="Concise, accurate title for the summarized content")
    summary: str = Field(
        ...,
        description="Well-structured, plain-English summary strictly faithful to the source material. Use paragraphs separated by blank lines.",
    )
    important_points: List[str] = Field(
        ...,
        description="Key facts and main points from the source, ordered logically.",
    )
    key_takeaways: List[str] = Field(
        ...,
        description="Actionable or memorable conclusions a reader should remember.",
    )
    keywords: List[str] = Field(
        ...,
        description="8 to 12 concise, high-value keywords or phrases from the source.",
    )
    timestamps: List[TimestampItem] = Field(
        default_factory=list,
        description="For YouTube videos only: 4 to 8 real timestamps strictly taken from the transcript markers.",
    )
    sections: List[SectionSummaryItem] = Field(
        default_factory=list,
        description="For PDF documents (or long multi-section articles): chapter-wise or section-wise summaries.",
    )
    definitions: List[DefinitionItem] = Field(
        default_factory=list,
        description="For PDF documents or educational content: key concepts and important definitions explained in simple English.",
    )


LENGTH_GUIDE = {
    "short": (
        "SHORT summary: 1 crisp paragraph (60-110 words) for `summary`, "
        "3-4 concise `important_points`, and 2-3 `key_takeaways`."
    ),
    "medium": (
        "MEDIUM summary: 2-3 clear paragraphs (160-280 words) for `summary`, "
        "5-7 `important_points`, and 3-5 `key_takeaways`."
    ),
    "detailed": (
        "DETAILED summary: 4-6 thorough, well-structured paragraphs (350-600 words) for `summary`, "
        "8-12 `important_points`, and 5-7 `key_takeaways`."
    ),
}


def _build_prompt(
    source_type: SourceType,
    content: str,
    length: SummaryLength,
    title_hint: Optional[str] = None,
) -> str:
    length_instruction = LENGTH_GUIDE[length]

    source_specific = {
        "youtube": (
            "This input is a timestamped YouTube video transcript (markers look like [MM:SS] or [H:MM:SS]). "
            "Populate `timestamps` with 4 to 8 accurate, meaningful topic milestones using ONLY timestamp values "
            "that appear in the transcript (compute `seconds` accurately as an integer). "
            "Remove verbal filler, greetings, sponsorship plugs, and repeated phrases. "
            "Leave `sections` and `definitions` empty unless the video explicitly teaches technical terms."
        ),
        "url": (
            "This input is the extracted main text of a public webpage or article. "
            "Ignore any leftover navigation labels, cookie notices, or boilerplate. "
            "If the article has distinct sections, include concise `sections`; leave `timestamps` empty."
        ),
        "text": (
            "This input is raw text, notes, or an article pasted by the user. "
            "Remove repetitive, redundant, and irrelevant sentences, rewrite in clear simple English, "
            "and highlight the core ideas and keywords. Leave `timestamps` empty."
        ),
        "pdf": (
            "This input is extracted text from a PDF document with page markers and optional Table of Contents / detected headings. "
            "You MUST generate meaningful chapter-wise or section-wise summaries in `sections` (each with a clear `heading`, concise `summary`, and 2-4 `key_points`). "
            "Also populate `definitions` with 3-8 key concepts or important terms clearly defined in simple English based on the document. "
            "Leave `timestamps` empty."
        ),
    }[source_type]

    title_line = f'Suggested title: "{title_hint}". Use or lightly refine it if accurate.' if title_hint else (
        "Generate a crisp, accurate `title` that reflects the core topic."
    )

    return f"""You are SmartSummarizer, an expert AI content simplifier and editor.

STRICT RULES:
1. Rely ONLY on facts explicitly present in the source content below. Never invent, extrapolate, or add outside facts.
2. Write in clear, simple, natural English suitable for a general reader.
3. Eliminate filler, repetition, fluff, and irrelevant tangents.
4. Keep numbers, names, dates, and technical accuracy exact.
5. Follow the requested length strictly: {length_instruction}
6. {title_line}
7. {source_specific}
8. Return strictly valid JSON matching the requested schema.

SOURCE CONTENT ({source_type.upper()}):
\"\"\"
{content}
\"\"\"
"""


def _parse_json_fallback(raw_text: str) -> dict:
    """Safely extract a JSON object even if wrapped in markdown fences."""
    cleaned = raw_text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
    if fence:
        cleaned = fence.group(1)
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end > start:
        cleaned = cleaned[start : end + 1]
    return json.loads(cleaned)


def _timestamp_to_seconds(ts: str) -> int:
    parts = [p for p in ts.strip().split(":") if p.isdigit()]
    if len(parts) == 3:
        return int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])
    if len(parts) == 2:
        return int(parts[0]) * 60 + int(parts[1])
    return 0


FALLBACK_GEMINI_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
]


def _candidate_models(primary_model: str) -> List[str]:
    ordered: List[str] = []
    for m in [primary_model.strip(), *FALLBACK_GEMINI_MODELS]:
        if m and m not in ordered:
            ordered.append(m)
    return ordered


def _is_retryable_or_fallback_error(exc: Exception) -> bool:
    err_name = type(exc).__name__.lower()
    lower_err = str(exc).lower()
    code = getattr(exc, "code", None)
    if code in (404, 429, 500, 502, 503, 504):
        return True
    if "servererror" in err_name:
        return True
    return any(
        token in lower_err
        for token in (
            "503",
            "500",
            "504",
            "unavailable",
            "overloaded",
            "high demand",
            "internal",
            "not found",
            "no longer available",
            "quota",
            "429",
            "rate limit",
            "resource_exhausted",
        )
    )


def _run_gemini_structured_call(
    settings: Settings,
    contents,
) -> tuple[GeminiStructuredSummary, str]:
    api_key = settings.gemini_api_key.strip()
    client = genai.Client(api_key=api_key)
    config = types.GenerateContentConfig(
        temperature=0.2,
        response_mime_type="application/json",
        response_schema=GeminiStructuredSummary,
    )

    candidates = _candidate_models(settings.gemini_model)
    response = None
    used_model = settings.gemini_model
    last_exc: Optional[Exception] = None

    for idx, model_name in enumerate(candidates):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
            used_model = model_name
            break
        except Exception as exc:
            last_exc = exc
            lower_err = str(exc).lower()
            if "api key" in lower_err or "api_key" in lower_err or "401" in lower_err or "permission" in lower_err:
                raise GeminiServiceError(
                    "Invalid or unauthorized Gemini API key. Please verify GEMINI_API_KEY in backend environment variables.",
                    status_code=502,
                ) from exc
            if idx < len(candidates) - 1 and _is_retryable_or_fallback_error(exc):
                time.sleep(0.5)
                continue
            break

    if response is None:
        exc = last_exc or RuntimeError("Unknown Gemini error")
        lower_err = str(exc).lower()
        code = getattr(exc, "code", None)
        if code == 429 or "quota" in lower_err or "429" in lower_err or "rate limit" in lower_err or "resource_exhausted" in lower_err:
            raise GeminiServiceError(
                "Gemini API rate limit or quota exceeded. Please wait a moment and try again.",
                status_code=429,
            ) from exc
        if code in (500, 503, 504) or "servererror" in type(exc).__name__.lower() or "unavailable" in lower_err or "overloaded" in lower_err:
            raise GeminiServiceError(
                "Google Gemini is temporarily experiencing high demand. Please try again in a few seconds.",
                status_code=503,
            ) from exc
        raise GeminiServiceError(
            f"AI summarization failed ({type(exc).__name__}). Please verify your Gemini API configuration and try again.",
            status_code=502,
        ) from exc

    raw_text = (getattr(response, "text", None) or "").strip()
    if not raw_text:
        raise GeminiServiceError(
            "Gemini returned an empty response. The content may have been blocked by safety filters or was too short.",
            status_code=502,
        )

    try:
        parsed_data = _parse_json_fallback(raw_text)
        result = GeminiStructuredSummary.model_validate(parsed_data)
    except Exception as exc:
        raise GeminiServiceError(
            "Could not parse the structured summary returned by Gemini. Please try generating again.",
            status_code=502,
        ) from exc

    # Ensure timestamp seconds match formatted time strings reliably
    fixed_timestamps: List[TimestampItem] = []
    for item in result.timestamps:
        secs = item.seconds if item.seconds > 0 else _timestamp_to_seconds(item.time)
        fixed_timestamps.append(TimestampItem(time=item.time, seconds=secs, topic=item.topic))
    result.timestamps = fixed_timestamps

    return result, used_model


def summarize_with_gemini(
    settings: Settings,
    source_type: SourceType,
    content: str,
    length: SummaryLength = "medium",
    title_hint: Optional[str] = None,
) -> tuple[GeminiStructuredSummary, str]:
    if not settings.gemini_configured:
        raise GeminiServiceError(
            "GEMINI_API_KEY is not configured on the backend server. "
            "Add your Google Gemini API key to backend/.env and restart the backend.",
            status_code=503,
        )

    prompt = _build_prompt(
        source_type=source_type,
        content=content,
        length=length,
        title_hint=title_hint,
    )
    return _run_gemini_structured_call(settings, prompt)


def summarize_youtube_url_with_gemini(
    settings: Settings,
    canonical_url: str,
    length: SummaryLength = "medium",
    title_hint: Optional[str] = None,
) -> tuple[GeminiStructuredSummary, str]:
    """Summarize a public YouTube URL natively via Gemini multimodal video input."""
    if not settings.gemini_configured:
        raise GeminiServiceError(
            "GEMINI_API_KEY is not configured on the backend server. "
            "Add your Google Gemini API key to backend/.env and restart the backend.",
            status_code=503,
        )

    length_instruction = LENGTH_GUIDE[length]
    title_line = (
        f'Suggested title: "{title_hint}". Use or lightly refine it if accurate.'
        if title_hint
        else "Generate a crisp, accurate `title` that reflects the video's topic."
    )
    prompt = f"""You are SmartSummarizer, an expert AI content simplifier and editor.

Analyze the attached public YouTube video directly from its actual spoken audio and visual content.

STRICT RULES:
1. Rely ONLY on facts explicitly present in the video. Never invent, extrapolate, or add outside facts.
2. Write in clear, simple, natural English suitable for a general reader.
3. Eliminate filler, greetings, sponsorships, repetition, and fluff.
4. Keep names, numbers, dates, and technical accuracy exact.
5. Follow the requested length strictly: {length_instruction}
6. {title_line}
7. Populate `timestamps` with 4 to 8 accurate topic milestones formatted as MM:SS (or H:MM:SS) with exact integer `seconds`.
8. Leave `sections` and `definitions` empty unless the video explicitly teaches structured sections or technical terms.
9. Return strictly valid JSON matching the requested schema.
"""
    contents = [
        types.Part(file_data=types.FileData(file_uri=canonical_url)),
        prompt,
    ]
    return _run_gemini_structured_call(settings, contents)


def compute_word_and_reading_stats(original_text: str, summary_text: str) -> dict:
    orig_words = len(re.findall(r"\b\w+\b", original_text))
    sum_words = len(re.findall(r"\b\w+\b", summary_text))
    # Average reading speed ~220 words per minute
    orig_mins = max(1, round(orig_words / 220)) if orig_words > 0 else 1
    sum_mins = max(1, round(sum_words / 220)) if sum_words > 0 else 1
    if orig_words > 0 and orig_words > sum_words:
        saved_pct = min(99, max(0, round((1 - (sum_words / orig_words)) * 100)))
    else:
        saved_pct = 0
    return {
        "original_word_count": orig_words,
        "summary_word_count": sum_words,
        "original_reading_time_minutes": orig_mins,
        "reading_time_minutes": sum_mins,
        "time_saved_percent": saved_pct,
    }
