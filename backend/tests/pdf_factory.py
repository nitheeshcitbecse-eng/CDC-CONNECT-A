"""Tiny text PDFs for tests, built by hand so the tests need no PDF-writing library."""

RESUME_LINES = [
    "Asha Kumar - Backend Engineer",
    "Experience: 2 years building REST APIs with Python, FastAPI and PostgreSQL at Nimbus Labs.",
    "Projects: payments reconciliation service, SQL reporting pipeline, Docker based deployments.",
    "Skills: Python, SQL, FastAPI, Docker, Git, Linux, unit testing with pytest.",
    "Education: B.E. Computer Science and Engineering, Chennai Institute of Technology, 2023.",
]


def make_pdf(lines: list[str]) -> bytes:
    """A one-page PDF whose text layer is `lines` (Helvetica, so every PDF reader can extract it)."""
    operations = ["BT", "/F1 11 Tf", "14 TL", "50 760 Td"]
    for line in lines:
        escaped = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        operations.append(f"({escaped}) Tj T*")
    operations.append("ET")
    stream = "\n".join(operations).encode("latin-1")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % number + body + b"\nendobj\n"
    xref_at = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    for offset in offsets:
        out += b"%010d 00000 n \n" % offset
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objects) + 1, xref_at)
    return bytes(out)


def resume_pdf(*extra_lines: str) -> bytes:
    """A text resume of well over 200 characters, plus any marker lines a test needs."""
    return make_pdf([*RESUME_LINES, *extra_lines])


def scanned_pdf() -> bytes:
    """A PDF with almost no text layer, like a scanned image."""
    return make_pdf(["Resume"])
