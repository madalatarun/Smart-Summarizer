import re
from dataclasses import dataclass, field
from typing import List

import pymupdf


class PdfExtractionError(Exception):
    """Raised when an uploaded PDF cannot be validated or parsed."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass
class PdfExtractionResult:
    title: str
    page_count: int
    content: str
    toc_headings: List[str] = field(default_factory=list)


def _clean_page_text(text: str) -> str:
    text = text.replace("\x00", "")
    # De-hyphenate words broken across line endings
    text = re.sub(r"(\w)-\n(\w)", r"\1\2", text)
    # Collapse excessive blank lines while preserving paragraphs
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _detect_page_headings(page: pymupdf.Page) -> List[str]:
    """Identify likely section headings by font size relative to the page median."""
    headings: List[str] = []
    try:
        blocks = page.get_text("dict").get("blocks", [])
        sizes: List[float] = []
        candidates: List[tuple[float, str]] = []
        for block in blocks:
            for line in block.get("lines", []):
                spans = line.get("spans", [])
                if not spans:
                    continue
                line_text = "".join(sp.get("text", "") for sp in spans).strip()
                if not line_text or len(line_text) < 3 or len(line_text) > 120:
                    continue
                max_size = max(float(sp.get("size", 0)) for sp in spans)
                is_bold = any("bold" in str(sp.get("font", "")).lower() for sp in spans)
                sizes.append(max_size)
                candidates.append((max_size + (0.8 if is_bold else 0.0), line_text))

        if not sizes:
            return []
        sizes.sort()
        median_size = sizes[len(sizes) // 2]
        for score, text in candidates:
            if score >= median_size * 1.22 and not re.match(r"^\d+$", text):
                if text not in headings:
                    headings.append(text)
    except Exception:
        return []
    return headings[:5]


def extract_pdf_content(
    file_bytes: bytes,
    filename: str,
    max_size_mb: int = 20,
    max_pages: int = 150,
    max_chars: int = 120000,
) -> PdfExtractionResult:
    if not file_bytes:
        raise PdfExtractionError("The uploaded PDF file is empty.", status_code=400)

    if len(file_bytes) > max_size_mb * 1024 * 1024:
        raise PdfExtractionError(
            f"PDF exceeds the maximum allowed size of {max_size_mb} MB.",
            status_code=413,
        )

    if not file_bytes.lstrip()[:5].startswith(b"%PDF-"):
        raise PdfExtractionError(
            "Invalid file format. Please upload a genuine PDF document (.pdf).",
            status_code=400,
        )

    try:
        doc = pymupdf.open(stream=file_bytes, filetype="pdf")
    except Exception as exc:
        raise PdfExtractionError(
            "Could not open this PDF document. It may be corrupted or unsupported.",
            status_code=400,
        ) from exc

    try:
        if doc.is_encrypted:
            raise PdfExtractionError(
                "This PDF is password-protected. Please upload an unlocked copy.",
                status_code=400,
            )

        page_count = doc.page_count
        if page_count == 0:
            raise PdfExtractionError("This PDF document contains no pages.", status_code=400)

        if page_count > max_pages:
            raise PdfExtractionError(
                f"This PDF has {page_count} pages, which exceeds the {max_pages}-page limit.",
                status_code=413,
            )

        metadata = doc.metadata or {}
        meta_title = (metadata.get("title") or "").strip()
        fallback_title = re.sub(r"\.pdf$", "", filename, flags=re.IGNORECASE).replace("_", " ").strip()
        title = meta_title or fallback_title or "Uploaded PDF Document"

        toc_raw = doc.get_toc() or []
        toc_headings = [str(entry[1]).strip() for entry in toc_raw if len(entry) >= 2 and str(entry[1]).strip()]

        sections: List[str] = []
        total_chars = 0

        for idx in range(page_count):
            page = doc.load_page(idx)
            raw_text = page.get_text("text") or ""
            cleaned = _clean_page_text(raw_text)
            if not cleaned:
                continue

            detected_heads = _detect_page_headings(page)
            header = f"\n--- Page {idx + 1}"
            if detected_heads:
                header += f" | Detected headings: {', '.join(detected_heads[:3])}"
            header += " ---\n"
            block = header + cleaned
            sections.append(block)
            total_chars += len(block)

            if total_chars >= max_chars:
                sections.append("\n...[remaining pages truncated to stay within processing limits]")
                break

        combined = "\n".join(sections).strip()
        if len(combined) < 50:
            raise PdfExtractionError(
                "No readable text was found in this PDF. It appears to be scanned or image-based—try running OCR first.",
                status_code=422,
            )

        if toc_headings:
            toc_block = "Table of Contents:\n" + "\n".join(f"- {h}" for h in toc_headings[:40]) + "\n"
            combined = toc_block + "\n" + combined

        if len(combined) > max_chars:
            combined = combined[:max_chars]

        return PdfExtractionResult(
            title=title[:400],
            page_count=page_count,
            content=combined,
            toc_headings=toc_headings[:40],
        )
    finally:
        doc.close()
