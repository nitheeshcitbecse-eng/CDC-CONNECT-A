"""The college's calendar. Deadlines and shown times follow settings.TIMEZONE, not the server.

Hosts and containers usually run in UTC, 5.5 hours behind India: with date.today() an
apply-by date would only pass at 05:30 the next morning, college time.
"""

from datetime import UTC, date, datetime
from functools import lru_cache
from zoneinfo import ZoneInfo

from app.config import settings


@lru_cache
def college_tz() -> ZoneInfo:
    return ZoneInfo(settings.TIMEZONE)


def today() -> date:
    """Today's date where the college is."""
    return datetime.now(college_tz()).date()


def local_time(value: datetime) -> datetime:
    """A stored timestamp in college time. SQLite gives naive values, which are UTC."""
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.astimezone(college_tz())
