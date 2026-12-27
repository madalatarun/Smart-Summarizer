import io
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer

from app.schemas import ExportRequest


def build_txt_export(data: ExportRequest) -> bytes:
    lines: list[str] = [
        "================================================================",
        "  SMARTSUMMARIZER - AI CONTENT SIMPLIFIER",
        "================================================================",
        f"Title: {data.title or 'Untitled Summary'}",
        f"Source Type: {data.source_type.upper()}",
        f"Summary Length: {data.summary_length.capitalize()}",
        f"Estimated Reading Time: {data.reading_time_minutes} min",
    ]
    if data.source_label:
        lines.append(f"Source: {data.source_label}")
    lines.extend(["", "SUMMARY", "----------------------------------------------------------------", data.summary.strip()])

    if data.important_points:
        lines.extend(["", "IMPORTANT POINTS", "----------------------------------------------------------------"])
        lines.extend(f"- {pt}" for pt in data.important_points)

    if data.key_takeaways:
        lines.extend(["", "KEY TAKEAWAYS", "----------------------------------------------------------------"])
        lines.extend(f"* {tk}" for tk in data.key_takeaways)

    if data.timestamps:
        lines.extend(["", "VIDEO TIMESTAMPS", "----------------------------------------------------------------"])
        lines.extend(f"[{ts.time}] {ts.topic}" for ts in data.timestamps)

    if data.sections:
        lines.extend(["", "SECTION-WISE SUMMARIES", "----------------------------------------------------------------"])
        for sec in data.sections:
            lines.append(f"\n## {sec.heading}")
            lines.append(sec.summary)
            for kp in sec.key_points:
                lines.append(f"  - {kp}")

    if data.definitions:
        lines.extend(["", "KEY CONCEPTS & DEFINITIONS", "----------------------------------------------------------------"])
        for item in data.definitions:
            lines.append(f"- {item.term}: {item.definition}")

    if data.keywords:
        lines.extend(["", "IMPORTANT KEYWORDS", "----------------------------------------------------------------"])
        lines.append(", ".join(data.keywords))

    lines.append("")
    return "\n".join(lines).encode("utf-8")


def _safe(text: str) -> str:
    return escape(text or "").replace("\n", "<br/>")


def build_pdf_export(data: ExportRequest) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=0.7 * inch,
        rightMargin=0.7 * inch,
        topMargin=0.65 * inch,
        bottomMargin=0.65 * inch,
        title=data.title or "SmartSummarizer Summary",
        author="SmartSummarizer",
    )

    styles = getSampleStyleSheet()
    primary = colors.HexColor("#2563EB")
    slate_dark = colors.HexColor("#0F172A")
    slate_mid = colors.HexColor("#475569")
    border_col = colors.HexColor("#DBEAFE")

    brand_style = ParagraphStyle(
        "Brand",
        parent=styles["Normal"],
        fontSize=9,
        textColor=primary,
        fontName="Helvetica-Bold",
        spaceAfter=4,
    )
    title_style = ParagraphStyle(
        "DocTitle",
        parent=styles["Title"],
        fontSize=20,
        leading=24,
        textColor=slate_dark,
        alignment=0,
        spaceAfter=6,
    )
    meta_style = ParagraphStyle(
        "Meta",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=slate_mid,
        spaceAfter=12,
    )
    h2_style = ParagraphStyle(
        "SectionH2",
        parent=styles["Heading2"],
        fontSize=12.5,
        leading=16,
        textColor=primary,
        spaceBefore=12,
        spaceAfter=5,
    )
    h3_style = ParagraphStyle(
        "SectionH3",
        parent=styles["Heading3"],
        fontSize=10.5,
        leading=14,
        textColor=slate_dark,
        spaceBefore=8,
        spaceAfter=3,
    )
    body_style = ParagraphStyle(
        "Body",
        parent=styles["Normal"],
        fontSize=10,
        leading=15,
        textColor=slate_dark,
        spaceAfter=6,
    )
    bullet_style = ParagraphStyle(
        "Bullet",
        parent=body_style,
        leftIndent=14,
        firstLineIndent=-8,
        spaceAfter=4,
    )

    story = [
        Paragraph("SMARTSUMMARIZER  |  AI CONTENT SIMPLIFIER", brand_style),
        Paragraph(_safe(data.title or "Untitled Summary"), title_style),
    ]

    meta_parts = [
        f"Source: {data.source_type.upper()}",
        f"Length: {data.summary_length.capitalize()}",
        f"Reading Time: {data.reading_time_minutes} min",
    ]
    story.append(Paragraph("  •  ".join(meta_parts), meta_style))
    if data.source_label:
        story.append(Paragraph(f"<i>{_safe(data.source_label[:180])}</i>", meta_style))
    story.append(HRFlowable(width="100%", thickness=1, color=border_col, spaceAfter=10))

    story.append(Paragraph("Summary", h2_style))
    for para in data.summary.split("\n\n"):
        cleaned = para.strip()
        if cleaned:
            story.append(Paragraph(_safe(cleaned), body_style))

    if data.important_points:
        story.append(Paragraph("Important Points", h2_style))
        for pt in data.important_points:
            story.append(Paragraph(f"•  {_safe(pt)}", bullet_style))

    if data.key_takeaways:
        story.append(Paragraph("Key Takeaways", h2_style))
        for tk in data.key_takeaways:
            story.append(Paragraph(f"✓  {_safe(tk)}", bullet_style))

    if data.timestamps:
        story.append(Paragraph("Video Timestamps", h2_style))
        for ts in data.timestamps:
            story.append(Paragraph(f"<b>[{_safe(ts.time)}]</b>  {_safe(ts.topic)}", bullet_style))

    if data.sections:
        story.append(Paragraph("Section-Wise Summaries", h2_style))
        for sec in data.sections:
            story.append(Paragraph(_safe(sec.heading), h3_style))
            story.append(Paragraph(_safe(sec.summary), body_style))
            for kp in sec.key_points:
                story.append(Paragraph(f"•  {_safe(kp)}", bullet_style))

    if data.definitions:
        story.append(Paragraph("Key Concepts & Definitions", h2_style))
        for item in data.definitions:
            story.append(Paragraph(f"<b>{_safe(item.term)}:</b> {_safe(item.definition)}", bullet_style))

    if data.keywords:
        story.append(Paragraph("Important Keywords", h2_style))
        story.append(Paragraph(_safe("  •  ".join(data.keywords)), body_style))

    def _add_page_number(canvas, doc_obj):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(slate_mid)
        canvas.drawRightString(A4[0] - 0.7 * inch, 0.38 * inch, f"Generated by SmartSummarizer  |  Page {doc_obj.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=_add_page_number, onLaterPages=_add_page_number)
    buffer.seek(0)
    return buffer.read()
