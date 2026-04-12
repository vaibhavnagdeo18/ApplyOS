"""
Retry decorator with failure-type-aware backoff.
Usage:
    @with_retry(max_attempts=2, backoff_seconds=(30, 90))
    def run_agent_browse(...):
        ...
"""
import time
import functools
import logging

logger = logging.getLogger(__name__)


class CaptchaError(Exception):
    """Raised when a CAPTCHA is detected — never retried."""


class ApplicationFormNotFoundError(Exception):
    """Raised when the apply form cannot be located — never retried."""


def with_retry(max_attempts: int = 3, backoff_seconds: tuple = (10, 30, 60)):
    """
    Decorator that retries a function on failure with exponential-ish backoff.

    - CaptchaError and ApplicationFormNotFoundError are never retried.
    - All other exceptions are retried up to max_attempts times.
    - Each retry waits backoff_seconds[attempt] before the next attempt.
    """
    def decorator(fn):
        @functools.wraps(fn)
        def wrapper(*args, **kwargs):
            for attempt in range(max_attempts):
                try:
                    return fn(*args, **kwargs)
                except (CaptchaError, ApplicationFormNotFoundError):
                    raise  # never retry these
                except Exception as e:
                    if attempt == max_attempts - 1:
                        raise
                    wait = backoff_seconds[min(attempt, len(backoff_seconds) - 1)]
                    logger.warning(
                        f"[retry] {fn.__name__} attempt {attempt + 1}/{max_attempts} "
                        f"failed: {e}. Retrying in {wait}s..."
                    )
                    time.sleep(wait)
        return wrapper
    return decorator
