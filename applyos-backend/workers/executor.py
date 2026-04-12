"""
Thread pool executor with per-user run lock.
Prevents the same user from launching multiple concurrent agent runs.
"""
import threading
import logging
from concurrent.futures import ThreadPoolExecutor

logger = logging.getLogger(__name__)

# Module-level executor — survives request lifecycle
_executor = ThreadPoolExecutor(max_workers=8)
_running_users: set[str] = set()
_lock = threading.Lock()


def is_user_running(user_id: str) -> bool:
    with _lock:
        return user_id in _running_users


def submit_run(user_id: str, fn, *args, **kwargs) -> bool:
    """
    Submit fn(*args, **kwargs) to the thread pool, guarded by a per-user lock.
    Returns True if submitted, False if user already has a run in progress.
    """
    with _lock:
        if user_id in _running_users:
            return False
        _running_users.add(user_id)

    def wrapped():
        try:
            fn(*args, **kwargs)
        except Exception as e:
            logger.error(f"[executor] run for user '{user_id}' raised: {e}")
        finally:
            with _lock:
                _running_users.discard(user_id)

    _executor.submit(wrapped)
    return True


def release_user(user_id: str):
    """Manually release the per-user lock (e.g., after cancellation)."""
    with _lock:
        _running_users.discard(user_id)
