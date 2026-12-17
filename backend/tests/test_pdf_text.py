"""Resume PDF checks and text extraction (in memory)."""

import pytest

from app.core.errors import BadRequest, PayloadTooLarge, Unprocessable
from app.services.pdf_text import (
    MAX_TEXT_CHARS,
    SCANNED_PDF,
    normalize_text,
    resume_text_from_pdf,
    validate_pdf,
)
from tests.pdf_factory import make_pdf, resume_pdf, scanned_pdf


def test_text_pdf_is_read():
    text = resume_text_from_pdf(resume_pdf("MARKER line"), "application/pdf", max_mb=5)
    assert "FastAPI and PostgreSQL" in text
    assert "MARKER line" in text


def test_content_type_parameters_and_case_are_fine():
    validate_pdf(resume_pdf(), "Application/PDF; charset=binary", max_mb=5)


@pytest.mark.parametrize(
    ("data", "content_type"),
    [
        (b"<html>not a pdf</html>", "application/pdf"),  # labelled PDF, isn't one
        (resume_pdf(), "image/png"),  # a PDF, labelled as something else
        (resume_pdf(), None),
        (b"PK\x03\x04 a .docx file", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    ],
)
def test_non_pdf_is_refused(data, content_type):
    with pytest.raises(BadRequest) as caught:
        validate_pdf(data, content_type, max_mb=5)
    assert caught.value.status_code == 400
    assert caught.value.code == "not_pdf"


def test_too_large_is_413():
    big = resume_pdf() + b"%" * (1024 * 1024)
    with pytest.raises(PayloadTooLarge) as caught:
        validate_pdf(big, "application/pdf", max_mb=1)
    assert caught.value.status_code == 413
    assert "1 MB" in caught.value.message


def test_scanned_pdf_without_text_is_422():
    with pytest.raises(Unprocessable) as caught:
        resume_text_from_pdf(scanned_pdf(), "application/pdf", max_mb=5)
    assert caught.value.status_code == 422
    assert caught.value.message == SCANNED_PDF


def test_damaged_pdf_is_a_clear_400():
    with pytest.raises(BadRequest) as caught:
        resume_text_from_pdf(b"%PDF-1.7\n this is not really a pdf", "application/pdf", max_mb=5)
    assert caught.value.code == "unreadable_pdf"


def test_text_is_truncated_for_the_llm():
    lines = [f"Line {n}: Python SQL FastAPI Docker Kubernetes project experience" for n in range(52)]
    pages_of_text = make_pdf(lines)
    text = resume_text_from_pdf(pages_of_text, "application/pdf", max_mb=5)
    assert len(text) <= MAX_TEXT_CHARS
    assert "Line 0:" in text


def test_normalize_text_drops_nul_and_extra_space():
    assert normalize_text("  Python \x00 SQL  \n\n\n\n  Docker  ") == "Python SQL\n\nDocker"
