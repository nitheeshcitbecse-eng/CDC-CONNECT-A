from datetime import UTC, date, datetime

from app.core import clock
from app.models import Opening


class _FixedDatetime(datetime):
    """20:00 UTC on 13 Dec 2026 is 01:30 on 14 Dec in India."""

    @classmethod
    def now(cls, tz=None):
        return datetime(2026, 12, 13, 20, 0, tzinfo=UTC).astimezone(tz)


def test_deadlines_follow_college_time_not_the_server(monkeypatch):
    monkeypatch.setattr(clock, "datetime", _FixedDatetime)
    assert clock.today() == date(2026, 12, 14)
    # A drive whose last day was the 13th is closed once it is the 14th in Chennai,
    # not 5.5 hours later when a UTC server reaches midnight.
    assert Opening(apply_by=date(2026, 12, 13)).is_expired
    assert not Opening(apply_by=date(2026, 12, 14)).is_expired


def test_csv_times_are_college_time():
    # SQLite returns naive UTC timestamps; PostgreSQL returns aware ones.
    assert clock.local_time(datetime(2026, 12, 13, 8, 32)).strftime("%H:%M") == "14:02"
    assert clock.local_time(datetime(2026, 12, 13, 8, 32, tzinfo=UTC)).strftime("%H:%M") == "14:02"
