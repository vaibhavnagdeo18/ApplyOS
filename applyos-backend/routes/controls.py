"""
User controls API — adjust agent behavior without a full profile resave.

PATCH /api/profile/controls  — update one or more controls
GET  /api/profile/controls   — get current controls (if stored server-side)
POST /api/internal/send-digests — trigger daily email digests (cron-protected)
"""
import os
import threading
import logging
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from middleware.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter()

# In-memory controls store: {user_id: controls_dict}
# The frontend is the source of truth (localStorage); this is a server-side cache.
_controls_store: dict[str, dict] = {}
_store_lock = threading.Lock()

_DEFAULT_CONTROLS = {
    "confidence_threshold": 70,
    "daily_limit":          10,
    "blacklist_keywords":   [],
    "blacklist_companies":  [],
    "paused":               False,
    "auto_apply":           False,
    "require_cover_letter": True,
}


class ControlsUpdate(BaseModel):
    confidence_threshold: Optional[int] = None
    daily_limit:          Optional[int] = None
    blacklist_keywords:   Optional[List[str]] = None
    blacklist_companies:  Optional[List[str]] = None
    paused:               Optional[bool] = None
    auto_apply:           Optional[bool] = None
    require_cover_letter: Optional[bool] = None


def get_controls(user_id: str) -> dict:
    with _store_lock:
        stored = _controls_store.get(user_id, {})
    return {**_DEFAULT_CONTROLS, **stored}


def set_controls(user_id: str, updates: dict) -> dict:
    with _store_lock:
        current = {**_DEFAULT_CONTROLS, **_controls_store.get(user_id, {})}
        for key, val in updates.items():
            if val is not None and key in _DEFAULT_CONTROLS:
                current[key] = val
        _controls_store[user_id] = current
    return current


@router.get("/profile/controls")
async def get_user_controls(user_id: str = Depends(get_current_user)):
    """Return current controls for the user."""
    return get_controls(user_id)


@router.patch("/profile/controls")
async def patch_user_controls(
    body: ControlsUpdate,
    user_id: str = Depends(get_current_user),
):
    """
    Partially update user controls. Only sends what changed.
    The frontend can call this after changing pause state, threshold slider, etc.
    """
    updates = body.model_dump(exclude_none=True)
    updated = set_controls(user_id, updates)
    logger.info(f"[controls] Updated for user '{user_id}': {updates}")
    return updated


@router.post("/internal/send-digests")
async def trigger_digests(x_internal_key: str = Header(default="", alias="X-Internal-Key")):
    """
    Trigger daily email digests for all active users.
    Protected by X-Internal-Key header (set INTERNAL_KEY in .env).
    Call this from a cron job or cron-job.org.
    """
    expected_key = os.getenv("INTERNAL_KEY", "")
    if not expected_key or x_internal_key != expected_key:
        raise HTTPException(status_code=403, detail="Invalid internal key")

    from notifications.digest import send_daily_digest, build_stats_for_user
    from main import _agent_sessions

    sent = 0
    errors = 0

    # Collect unique users that have run sessions with jobs
    user_jobs: dict[str, list] = {}
    for state in _agent_sessions.values():
        uid = state.get("user_id", "anonymous")
        if uid == "anonymous":
            continue
        jobs = state.get("jobs") or []
        user_jobs.setdefault(uid, []).extend(jobs)

    for uid, jobs in user_jobs.items():
        # Need user email — stored in profile in the first job record or controls
        controls = get_controls(uid)
        email = controls.get("email", "")
        if not email:
            continue
        stats = build_stats_for_user(uid, jobs)
        ok = send_daily_digest(email, stats)
        if ok:
            sent += 1
        else:
            errors += 1

    logger.info(f"[digests] Sent: {sent}, errors: {errors}")
    return {"sent": sent, "errors": errors}
