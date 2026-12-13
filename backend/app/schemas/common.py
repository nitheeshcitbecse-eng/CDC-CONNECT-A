from typing import Literal

from app.utils.text import clean_text

BRANCHES = ("CSE", "IT", "AI & DS", "ECE", "EEE", "Mech")

Branch = Literal["CSE", "IT", "AI & DS", "ECE", "EEE", "Mech"]
JobType = Literal["full_time", "internship", "contract", "part_time"]
OpeningTypeLiteral = Literal["hiring_drive", "interview", "internship"]
ReferralStatusLiteral = Literal["active", "closed"]
OpeningStatusLiteral = Literal["open", "closed"]
AccountStatusLiteral = Literal["pending", "verified", "rejected"]

# Digits, spaces and dashes with an optional leading +: never a spreadsheet formula.
PHONE_PATTERN = r"^\+?[0-9][0-9 \-]{8,17}[0-9]$"

# bcrypt reads at most 72 bytes and refuses longer input. max_length counts characters,
# and a Tamil letter or an emoji is 3-4 bytes, so the byte length is checked too.
PASSWORD_MAX_BYTES = 72


def check_password_bytes(value: str) -> str:
    if len(value.encode("utf-8")) > PASSWORD_MAX_BYTES:
        # Shown as "Password: Too long. ..." (see middleware/error_handlers.py).
        raise ValueError("Too long. Use a shorter password (non-English letters and emoji count more).")
    return value

__all__ = [
    "BRANCHES",
    "PASSWORD_MAX_BYTES",
    "PHONE_PATTERN",
    "AccountStatusLiteral",
    "Branch",
    "JobType",
    "OpeningStatusLiteral",
    "OpeningTypeLiteral",
    "ReferralStatusLiteral",
    "check_password_bytes",
    "clean_text",
]
