import re
from dataclasses import dataclass, field
from typing import List, Optional
from urllib.parse import parse_qs, urlparse

import httpx
from youtube_transcript_api import YouTubeTranscriptApi
from youtube_transcript_api._errors import (
    NoTranscriptFound,
    RequestBlocked,
    TranscriptsDisabled,
    VideoUnavailable,
)

try:
    from youtube_transcript_api._errors import IpBlocked  # type: ignore[attr-defined]
except ImportError:  # pragma: no cover - older library versions
    IpBlocked = RequestBlocked  # type: ignore[misc,assignment]

VIDEO_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{11}$")


class YouTubeExtractionError(Exception):
    """Raised when a YouTube URL is invalid or its transcript cannot be extracted."""

    def __init__(
        self,
        message: str,
        status_code: int = 400,
        *,
        fallback_eligible: bool = False,
        video_id: Optional[str] = None,
        canonical_url: Optional[str] = None,
        title: Optional[str] = None,
    ):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.fallback_eligible = fallback_eligible
        self.video_id = video_id
        self.canonical_url = canonical_url
        self.title = title


@dataclass
class YouTubeExtractionResult:
    video_id: str
    canonical_url: str
    title: str
    language: str
    transcript_text: str
    timestamped_transcript: str
    segments: List[dict] = field(default_factory=list)


def extract_video_id(url: str) -> str:
    """Extract an 11-character YouTube video ID from common YouTube URL formats."""
    candidate = url.strip()
    if VIDEO_ID_PATTERN.match(candidate):
        return candidate

    if not candidate.startswith(("http://", "https://")):
        candidate = "https://" + candidate

    parsed = urlparse(candidate)
    host = (parsed.hostname or "").lower()
    if host.startswith("www."):
        host = host[4:]

    video_id: Optional[str] = None
    if host == "youtu.be":
        video_id = parsed.path.lstrip("/").split("/")[0]
    elif host in ("youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"):
        if parsed.path == "/watch":
            qs = parse_qs(parsed.query)
            video_id = (qs.get("v") or [None])[0]
        else:
            parts = [p for p in parsed.path.split("/") if p]
            if len(parts) >= 2 and parts[0] in ("embed", "shorts", "live", "v"):
                video_id = parts[1]

    if not video_id or not VIDEO_ID_PATTERN.match(video_id):
        raise YouTubeExtractionError(
            "Please enter a valid YouTube video URL (for example: https://www.youtube.com/watch?v=dQw4w9WgXcQ).",
            status_code=400,
        )
    return video_id


def format_timestamp(seconds: float) -> str:
    total = max(0, int(seconds))
    hours, remainder = divmod(total, 3600)
    minutes, secs = divmod(remainder, 60)
    if hours > 0:
        return f"{hours:d}:{minutes:02d}:{secs:02d}"
    return f"{minutes:02d}:{secs:02d}"


def _fetch_video_title(canonical_url: str, video_id: str) -> str:
    """Fetch the YouTube video title via the public oEmbed endpoint."""
    oembed_url = f"https://www.youtube.com/oembed?url={canonical_url}&format=json"
    try:
        with httpx.Client(timeout=8.0, follow_redirects=True) as client:
            resp = client.get(oembed_url, headers={"User-Agent": "SmartSummarizer/1.0"})
            if resp.status_code == 200:
                data = resp.json()
                title = (data.get("title") or "").strip()
                if title:
                    return title
    except Exception:
        pass
    return f"YouTube Video ({video_id})"


def _normalize_snippet(item) -> dict:
    if isinstance(item, dict):
        return {
            "text": str(item.get("text", "")).replace("\n", " ").strip(),
            "start": float(item.get("start", 0.0)),
            "duration": float(item.get("duration", 0.0)),
        }
    return {
        "text": str(getattr(item, "text", "")).replace("\n", " ").strip(),
        "start": float(getattr(item, "start", 0.0)),
        "duration": float(getattr(item, "duration", 0.0)),
    }


def _fetch_transcript_segments(video_id: str) -> tuple[List[dict], str]:
    """Fetch transcript snippets supporting both youtube-transcript-api v1.x and v0.x."""
    preferred_languages = ["en", "en-US", "en-GB", "en-IN"]

    # v1.x instance API
    api_instance = YouTubeTranscriptApi()
    if hasattr(api_instance, "list") and hasattr(api_instance, "fetch"):
        try:
            transcript_list = api_instance.list(video_id)
            chosen = None
            try:
                chosen = transcript_list.find_manually_created_transcript(preferred_languages)
            except Exception:
                try:
                    chosen = transcript_list.find_generated_transcript(preferred_languages)
                except Exception:
                    available = list(transcript_list)
                    if available:
                        chosen = available[0]
            if chosen is None:
                raise NoTranscriptFound(video_id, preferred_languages, [])

            raw = chosen.fetch()
            language = getattr(chosen, "language", "Unknown") or "Unknown"
            segments = [_normalize_snippet(s) for s in raw]
            return [s for s in segments if s["text"]], language
        except (TranscriptsDisabled, NoTranscriptFound, VideoUnavailable, RequestBlocked, IpBlocked):
            raise
        except Exception:
            # Fall back to direct fetch
            raw = api_instance.fetch(video_id, languages=preferred_languages)
            segments = [_normalize_snippet(s) for s in raw]
            return [s for s in segments if s["text"]], "English"

    # v0.x classmethod fallback
    raw = YouTubeTranscriptApi.get_transcript(video_id, languages=preferred_languages)
    segments = [_normalize_snippet(s) for s in raw]
    return [s for s in segments if s["text"]], "English"


def _build_timestamped_chunks(segments: List[dict], chunk_seconds: int = 30) -> str:
    """Group transcript lines into ~30s timestamped blocks for cleaner AI input."""
    if not segments:
        return ""
    lines: List[str] = []
    bucket_start = segments[0]["start"]
    bucket_words: List[str] = []

    for seg in segments:
        if bucket_words and (seg["start"] - bucket_start) >= chunk_seconds:
            lines.append(f"[{format_timestamp(bucket_start)}] {' '.join(bucket_words)}")
            bucket_start = seg["start"]
            bucket_words = []
        bucket_words.append(seg["text"])

    if bucket_words:
        lines.append(f"[{format_timestamp(bucket_start)}] {' '.join(bucket_words)}")
    return "\n".join(lines)


def extract_youtube_content(url: str, max_chars: int = 120000) -> YouTubeExtractionResult:
    video_id = extract_video_id(url)
    canonical_url = f"https://www.youtube.com/watch?v={video_id}"
    title = _fetch_video_title(canonical_url, video_id)

    try:
        segments, language = _fetch_transcript_segments(video_id)
    except TranscriptsDisabled as exc:
        raise YouTubeExtractionError(
            f"Captions/transcripts are disabled for \"{title}\". Try pasting the video notes or transcript into the Text tab.",
            status_code=422,
            fallback_eligible=True,
            video_id=video_id,
            canonical_url=canonical_url,
            title=title,
        ) from exc
    except NoTranscriptFound as exc:
        raise YouTubeExtractionError(
            f"No transcript was found for \"{title}\". This video may not have captions enabled.",
            status_code=422,
            fallback_eligible=True,
            video_id=video_id,
            canonical_url=canonical_url,
            title=title,
        ) from exc
    except VideoUnavailable as exc:
        raise YouTubeExtractionError(
            "This YouTube video is unavailable, private, or has been removed.",
            status_code=404,
            fallback_eligible=False,
        ) from exc
    except (RequestBlocked, IpBlocked) as exc:
        raise YouTubeExtractionError(
            "YouTube temporarily blocked transcript retrieval from this server. Please try again later or paste the transcript in the Text tab.",
            status_code=503,
            fallback_eligible=True,
            video_id=video_id,
            canonical_url=canonical_url,
            title=title,
        ) from exc
    except YouTubeExtractionError:
        raise
    except Exception as exc:
        raise YouTubeExtractionError(
            f"Could not extract a transcript for this video ({type(exc).__name__}). It may lack captions or be restricted.",
            status_code=422,
            fallback_eligible=True,
            video_id=video_id,
            canonical_url=canonical_url,
            title=title,
        ) from exc

    if not segments:
        raise YouTubeExtractionError(
            f"The transcript for \"{title}\" appears to be empty.",
            status_code=422,
            fallback_eligible=True,
            video_id=video_id,
            canonical_url=canonical_url,
            title=title,
        )

    plain_text = " ".join(s["text"] for s in segments)
    timestamped = _build_timestamped_chunks(segments, chunk_seconds=30)

    if len(timestamped) > max_chars:
        timestamped = timestamped[:max_chars] + "\n...[transcript truncated due to length]"

    return YouTubeExtractionResult(
        video_id=video_id,
        canonical_url=canonical_url,
        title=title,
        language=language,
        transcript_text=plain_text,
        timestamped_transcript=timestamped,
        segments=segments,
    )
