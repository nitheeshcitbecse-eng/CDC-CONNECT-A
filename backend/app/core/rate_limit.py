"""Slow down password guessing: too many wrong passwords in a short time are refused for a while.

Counts live in this process's memory, which suits one server process (the Dockerfile runs one).
Several processes or instances would each keep their own counts, so the limit would be looser.
Only failures count, and a successful sign-in clears the account's count.
"""

import math
import threading
import time
from collections import defaultdict, deque

from app.core.errors import TooManyRequests

WINDOW_SECONDS = 15 * 60
MAX_FAILURES_PER_ACCOUNT = 5  # wrong passwords for one email / roll number
MAX_FAILURES_PER_IP = 20  # wrong passwords from one network address, across accounts


class FailureLimiter:
    def __init__(self, window: float = WINDOW_SECONDS) -> None:
        self.window = window
        self._failures: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def _recent(self, key: str, now: float) -> deque[float]:
        times = self._failures[key]
        while times and times[0] <= now - self.window:
            times.popleft()
        if not times:
            self._failures.pop(key, None)
            return deque()
        return times

    def check(self, limits: dict[str, int], message: str) -> None:
        """Raise TooManyRequests if any key already has its maximum of recent failures."""
        now = time.monotonic()
        with self._lock:
            for key, limit in limits.items():
                times = self._recent(key, now)
                if len(times) >= limit:
                    minutes = max(1, math.ceil((times[0] + self.window - now) / 60))
                    unit = "minute" if minutes == 1 else "minutes"
                    raise TooManyRequests(message.format(wait=f"{minutes} {unit}"))

    def fail(self, *keys: str) -> None:
        now = time.monotonic()
        with self._lock:
            for key in keys:
                self._recent(key, now)
                self._failures[key].append(now)

    def clear(self, *keys: str) -> None:
        with self._lock:
            for key in keys:
                self._failures.pop(key, None)

    def reset(self) -> None:
        with self._lock:
            self._failures.clear()


limiter = FailureLimiter()

SIGN_IN_BLOCKED = "Too many wrong passwords. Wait {wait}, then try again."
PASSWORD_CHANGE_BLOCKED = "Too many wrong current passwords. Wait {wait}, then try again."


def account_key(identifier: str) -> str:
    return "account:" + identifier.strip().lower()


def ip_key(ip: str | None) -> str:
    return "ip:" + (ip or "unknown")


def user_key(user_id: int) -> str:
    return f"user:{user_id}"
