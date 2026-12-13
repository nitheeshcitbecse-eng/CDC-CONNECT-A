import csv
import io
from collections.abc import Iterable, Sequence

# Excel and Google Sheets run a cell starting with one of these as a formula, so text
# people typed (e.g. "=HYPERLINK(...)") is prefixed with a quote to keep it as text.
_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")

# Byte order mark: Excel then opens the file as UTF-8 (Tamil names, ₹ and so on).
BOM = "﻿"


def safe_cell(value: object) -> str:
    text = "" if value is None else str(value)
    return "'" + text if text.startswith(_FORMULA_PREFIXES) else text


def to_csv(header: Sequence[str], rows: Iterable[Sequence[object]]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(header)
    writer.writerows(rows)
    return buffer.getvalue()
