"""Recognise an uploaded image by its first bytes, not by the type the client claims."""

# extension -> how the file starts
_SIGNATURES = {
    ".png": lambda head: head.startswith(b"\x89PNG\r\n\x1a\n"),
    ".jpg": lambda head: head.startswith(b"\xff\xd8\xff"),
    ".webp": lambda head: len(head) >= 12 and head[:4] == b"RIFF" and head[8:12] == b"WEBP",
}


def image_extension(content: bytes) -> str | None:
    """'.png', '.jpg' or '.webp' for a PNG, JPEG or WebP file; None for anything else."""
    head = content[:16]
    return next((ext for ext, matches in _SIGNATURES.items() if matches(head)), None)
