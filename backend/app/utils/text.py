def clean_text(value: str | None) -> str | None:
    """Trim input; single-line text also has its inner whitespace collapsed. Empty becomes None."""
    if value is None:
        return None
    value = " ".join(value.split()) if "\n" not in value else value.strip()
    return value or None


LIKE_ESCAPE = "\\"


def like_pattern(query: str) -> str:
    """'%query%' for a contains search, with LIKE's own wildcards (% and _) matched literally.

    Use with .ilike(pattern, escape=LIKE_ESCAPE).
    """
    for char in (LIKE_ESCAPE, "%", "_"):
        query = query.replace(char, LIKE_ESCAPE + char)
    return f"%{query}%"


def slugify(value: str, fallback: str = "") -> str:
    """Lowercase ASCII letters and digits joined by dashes, for file names.

    ASCII only: the name goes into a Content-Disposition header, which must be Latin-1.
    """
    slug = "".join(ch if ch.isascii() and ch.isalnum() else "-" for ch in value.lower())
    while "--" in slug:
        slug = slug.replace("--", "-")
    return slug.strip("-") or fallback
