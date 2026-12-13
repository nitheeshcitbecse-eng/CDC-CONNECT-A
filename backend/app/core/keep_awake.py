"""Pings the API on an interval so free hosting tiers (e.g. Render) don't put it to sleep."""

import asyncio
import logging
import urllib.request

from app.config import settings

log = logging.getLogger(__name__)


def _ping(url: str) -> int:
    with urllib.request.urlopen(url, timeout=15) as response:  # noqa: S310 - URL comes from our own config
        return response.status


async def _loop(url: str, interval: int) -> None:
    log.info("Keep-awake enabled: pinging %s every %ss", url, interval)
    while True:
        await asyncio.sleep(interval)
        try:
            code = await asyncio.to_thread(_ping, url)
            log.debug("Keep-awake ping %s -> %s", url, code)
        except Exception as exc:  # network blips must never crash the app
            log.warning("Keep-awake ping failed: %s", exc)


def start_keep_awake() -> asyncio.Task | None:
    if not settings.KEEP_AWAKE_URL:
        return None
    interval = max(60, settings.KEEP_AWAKE_INTERVAL_SECONDS)
    return asyncio.create_task(_loop(settings.KEEP_AWAKE_URL, interval))
