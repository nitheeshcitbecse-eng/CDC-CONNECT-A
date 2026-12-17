"""The LLM client for AI resume shortlisting: Groq or OpenAI, through the one openai SDK.

Groq serves an OpenAI-compatible API, so only the base URL and the key differ.
"""

import logging
from functools import lru_cache

from openai import OpenAI

from app.config import settings

log = logging.getLogger(__name__)

GROQ_BASE_URL = "https://api.groq.com/openai/v1"
TIMEOUT_SECONDS = 60
# The SDK retries connection errors, 408, 409, 429 and 5xx responses with exponential backoff.
MAX_RETRIES = 3


class LlmNotConfigured(Exception):
    """The chosen provider has no API key. The message says which setting to fill in."""


def config_problem() -> str | None:
    """Why AI scoring can't run, written for the CDC; None when it is set up."""
    if not settings.llm_api_key:
        return f"AI scoring is not set up: add {settings.llm_api_key_name} to the backend .env and restart the server."
    return None


def log_llm_config() -> None:
    """Startup check, so a missing key shows up in the log now rather than in the first scoring task."""
    problem = config_problem()
    if problem:
        log.error("%s Resumes are still accepted and can be re-scored from the shortlist once it is set.", problem)
    else:
        log.info("AI shortlisting uses %s, model %s", settings.LLM_PROVIDER, settings.LLM_MODEL)


@lru_cache
def get_llm_client() -> OpenAI:
    """One shared client (it is thread-safe and pools its connections). Raises LlmNotConfigured without a key."""
    problem = config_problem()
    if problem:
        raise LlmNotConfigured(problem)
    if settings.LLM_PROVIDER == "groq":
        return OpenAI(
            api_key=settings.llm_api_key,
            base_url=GROQ_BASE_URL,
            timeout=TIMEOUT_SECONDS,
            max_retries=MAX_RETRIES,
        )
    return OpenAI(api_key=settings.llm_api_key, timeout=TIMEOUT_SECONDS, max_retries=MAX_RETRIES)
