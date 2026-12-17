"""Resume PDFs: check the upload and pull out its text, in memory only. Nothing is written to disk."""

import io
import logging
import re

import pdfplumber

from app.core.errors import BadRequest, PayloadTooLarge, Unprocessable

log = logging.getLogger(__name__)

PDF_CONTENT_TYPES = frozenset({"application/pdf", "application/x-pdf"})
PDF_SIGNATURE = b"%PDF"
MIN_TEXT_CHARS = 200
MAX_TEXT_CHARS = 15_000  # what is kept, and all the LLM ever sees
MAX_PAGES = 10  # a resume is a few pages; never parse a whole book

NOT_A_PDF = "Upload your resume as a PDF file."
SCANNED_PDF = "This looks like a scanned/image PDF. Upload a text-based PDF."
UNREADABLE_PDF = (
    "We couldn't read this PDF. It may be damaged or password-protected. Save it as a PDF again and upload that."
)


def too_large_message(max_mb: int) -> str:
    return f"Your resume must be under {max_mb} MB."


def validate_pdf(data: bytes, content_type: str | None, *, max_mb: int) -> None:
    """413 when too large; 400 unless the client calls it a PDF AND the bytes start like one."""
    if len(data) > max_mb * 1024 * 1024:
        raise PayloadTooLarge(too_large_message(max_mb))
    media_type = (content_type or "").split(";")[0].strip().lower()
    if media_type not in PDF_CONTENT_TYPES or not data.startswith(PDF_SIGNATURE):
        raise BadRequest(NOT_A_PDF, code="not_pdf")


def normalize_text(text: str) -> str:
    """Collapse runs of spaces, keep at most one blank line, and drop NUL (PostgreSQL text can't hold it)."""
    lines = (" ".join(line.split()) for line in text.replace("\x00", "").splitlines())
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def extract_text(data: bytes) -> str:
    """The text of the first MAX_PAGES pages. 400 for a damaged or encrypted file."""
    pages: list[str] = []
    try:
        with pdfplumber.open(io.BytesIO(data), pages=list(range(1, MAX_PAGES + 1))) as pdf:
            length = 0
            for page in pdf.pages:
                text = page.extract_text() or ""
                pages.append(text)
                length += len(text)
                if length >= MAX_TEXT_CHARS * 2:
                    break
    except Exception as error:  # pdfminer raises many error types for damaged or encrypted files
        log.info("Unreadable resume PDF (%s)", type(error).__name__)
        raise BadRequest(UNREADABLE_PDF, code="unreadable_pdf")
    return normalize_text("\n\n".join(pages))


def resume_text_from_pdf(data: bytes, content_type: str | None, *, max_mb: int) -> str:
    """Validated, extracted and truncated resume text. 422 when the PDF has (almost) no text layer."""
    validate_pdf(data, content_type, max_mb=max_mb)
    text = extract_text(data)
    if len(text) < MIN_TEXT_CHARS:
        raise Unprocessable(SCANNED_PDF, code="scanned_pdf")
    return text[:MAX_TEXT_CHARS]
