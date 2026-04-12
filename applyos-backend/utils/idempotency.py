"""
Idempotency guard — prevents duplicate job applications.

Uses an in-memory set keyed by (user_id, company_normalized, title_normalized).
This resets on server restart, which is acceptable for the current scale.

To migrate to persistent storage (Firestore / Redis):
  - Replace _applied_index with db.collection("applied_index")
  - is_already_applied: check doc.exists
  - mark_applied: doc.set(...)
"""
import threading
from datetime import datetime, timezone

_lock = threading.Lock()

# { compound_key: {"job_id": str, "applied_at": str} }
_applied_index: dict[str, dict] = {}


def _make_key(user_id: str, company: str, title: str) -> str:
    return f"{user_id}:{company.lower().strip()}:{title.lower().strip()}"


def is_already_applied(user_id: str, company: str, title: str) -> bool:
    """Return True if this user has already applied to this company+role."""
    key = _make_key(user_id, company, title)
    with _lock:
        return key in _applied_index


def mark_applied(user_id: str, company: str, title: str, job_id: str = "") -> None:
    """Record that this user applied to company+role."""
    key = _make_key(user_id, company, title)
    with _lock:
        _applied_index[key] = {
            "job_id":     job_id,
            "applied_at": datetime.now(timezone.utc).isoformat(),
        }


def get_today_application_count(user_id: str) -> int:
    """Count applications made by this user today (UTC)."""
    today = datetime.now(timezone.utc).date().isoformat()
    with _lock:
        return sum(
            1 for k, v in _applied_index.items()
            if k.startswith(f"{user_id}:") and v.get("applied_at", "").startswith(today)
        )


def get_all_applied(user_id: str) -> list[dict]:
    """Return all application records for a user."""
    with _lock:
        return [
            {"key": k, **v}
            for k, v in _applied_index.items()
            if k.startswith(f"{user_id}:")
        ]
