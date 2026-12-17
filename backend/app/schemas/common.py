from typing import Literal

from app.utils.text import clean_text

BRANCHES = ("CSE", "IT", "AI & DS", "ECE", "EEE", "Mech")

Branch = Literal["CSE", "IT", "AI & DS", "ECE", "EEE", "Mech"]
JobType = Literal["full_time", "internship", "contract", "part_time"]
OpeningTypeLiteral = Literal["hiring_drive", "interview", "internship"]
ReferralStatusLiteral = Literal["active", "closed"]
OpeningStatusLiteral = Literal["open", "closed"]
AccountStatusLiteral = Literal["pending", "verified", "rejected"]
CompanyComparison = Literal["much_better", "better", "similar", "lower", "unknown"]

# Digits, spaces and dashes with an optional leading +: never a spreadsheet formula.
PHONE_PATTERN = r"^\+?[0-9][0-9 \-]{8,17}[0-9]$"

# bcrypt reads at most 72 bytes and refuses longer input. max_length counts characters,
# and a Tamil letter or an emoji is 3-4 bytes, so the byte length is checked too.
PASSWORD_MAX_BYTES = 72

# AI shortlisting: the skills an opening lists, and how many applicants the CDC wants shortlisted.
MAX_REQUIRED_SKILLS = 30
SKILL_MAX_LENGTH = 60
SHORTLIST_MIN = 2
SHORTLIST_MAX = 5
DEFAULT_SHORTLIST_SIZE = 3


def check_password_bytes(value: str) -> str:
    if len(value.encode("utf-8")) > PASSWORD_MAX_BYTES:
        # Shown as "Password: Too long. ..." (see middleware/error_handlers.py).
        raise ValueError("Too long. Use a shorter password (non-English letters and emoji count more).")
    return value


def clean_skill_list(value):
    """Trimmed skill names, blanks dropped, duplicates (any case) removed, order kept.

    Anything that isn't a list is returned as is, for the field's own type error.
    """
    if not isinstance(value, list):
        return value
    skills: list[str] = []
    seen: set[str] = set()
    for item in value:
        name = clean_text(item) if isinstance(item, str) else item
        if name is None:
            continue
        if not isinstance(name, str):
            raise ValueError("each skill must be text")
        if len(name) > SKILL_MAX_LENGTH:
            raise ValueError(f"each skill can be at most {SKILL_MAX_LENGTH} characters")
        if name.casefold() not in seen:
            seen.add(name.casefold())
            skills.append(name)
    return skills


__all__ = [
    "BRANCHES",
    "DEFAULT_SHORTLIST_SIZE",
    "MAX_REQUIRED_SKILLS",
    "PASSWORD_MAX_BYTES",
    "PHONE_PATTERN",
    "SHORTLIST_MAX",
    "SHORTLIST_MIN",
    "SKILL_MAX_LENGTH",
    "AccountStatusLiteral",
    "Branch",
    "CompanyComparison",
    "JobType",
    "OpeningStatusLiteral",
    "OpeningTypeLiteral",
    "ReferralStatusLiteral",
    "check_password_bytes",
    "clean_skill_list",
    "clean_text",
]
