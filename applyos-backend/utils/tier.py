"""
Subscription tier model and limit enforcement.

Tiers:
  free  — 0 · 5 apps/day, 1 platform, basic AI matching
  pro   — ₹199/mo (early adopter) · 50 apps/month, 10/day, 3 platforms, preference learning
  power — ₹499/mo (early adopter) · unlimited apps, 50/day, all platforms, full analytics

Storage: Firestore when FIREBASE_SERVICE_ACCOUNT is set (persists across restarts);
falls back to in-memory when Firestore is unavailable (local dev / no creds).
"""
import os
import threading
import logging
from enum import Enum

logger = logging.getLogger(__name__)


class Tier(str, Enum):
    FREE  = "free"
    PRO   = "pro"
    POWER = "power"


TIER_LIMITS: dict[str, dict] = {
    Tier.FREE: {
        "monthly_apps":         150,   # 5/day * 30
        "daily_limit":          5,
        "platforms":            1,
        "preference_learning":  False,
        "analytics":            False,
        "price_inr":            0,
    },
    Tier.PRO: {
        "monthly_apps":         50,
        "daily_limit":          10,
        "platforms":            3,
        "preference_learning":  True,
        "analytics":            False,
        "price_inr":            199,
    },
    Tier.POWER: {
        "monthly_apps":         9999,
        "daily_limit":          50,
        "platforms":            5,
        "preference_learning":  True,
        "analytics":            True,
        "price_inr":            499,
    },
}

# In-memory cache / fallback: user_id → tier string
_user_tiers: dict[str, str] = {}
_lock = threading.Lock()

_COLLECTION = "profiles"
_FIELD      = "tier"


def _get_firestore():
    """
    Returns a Firestore client if Firebase Admin is (or can be) initialized.
    Returns None if credentials aren't available — caller falls back to in-memory.
    """
    sa_path    = os.getenv("FIREBASE_SERVICE_ACCOUNT", "")
    project_id = os.getenv("FIREBASE_PROJECT_ID", "")

    try:
        import firebase_admin
        from firebase_admin import firestore as fb_store

        if not firebase_admin._apps:
            if sa_path and os.path.exists(sa_path):
                from firebase_admin import credentials
                cred = credentials.Certificate(sa_path)
                firebase_admin.initialize_app(cred)
            elif project_id:
                # Application Default Credentials (works on GCP / Cloud Run)
                firebase_admin.initialize_app(options={"projectId": project_id})
            else:
                return None

        return fb_store.client()
    except Exception as e:
        logger.warning(f"[tier] Firestore unavailable — using in-memory: {e}")
        return None


def get_user_tier(user_id: str) -> str:
    db = _get_firestore()
    if db:
        try:
            doc = db.collection(_COLLECTION).document(user_id).get()
            if doc.exists:
                return doc.to_dict().get(_FIELD, Tier.FREE)
        except Exception as e:
            logger.warning(f"[tier] Firestore read failed for {user_id}: {e}")

    with _lock:
        return _user_tiers.get(user_id, Tier.FREE)


def set_user_tier(user_id: str, tier: str) -> None:
    """Called by Razorpay webhook handler on successful payment."""
    db = _get_firestore()
    if db:
        try:
            db.collection(_COLLECTION).document(user_id).set(
                {_FIELD: tier}, merge=True
            )
            logger.info(f"[tier] Firestore: {user_id} → {tier}")
        except Exception as e:
            logger.warning(f"[tier] Firestore write failed for {user_id}: {e}")

    # Always keep in-memory cache in sync
    with _lock:
        _user_tiers[user_id] = tier


def get_tier_limits(user_id: str) -> dict:
    tier = get_user_tier(user_id)
    return {**TIER_LIMITS.get(tier, TIER_LIMITS[Tier.FREE]), "tier": tier}


def check_monthly_app_limit(user_id: str, apps_this_month: int) -> tuple[bool, int]:
    """
    Returns (within_limit, limit).
    Call before each agent run — raises nothing, just returns False when over limit
    so the caller can decide how to respond.
    """
    limits = get_tier_limits(user_id)
    cap = limits["monthly_apps"]
    if cap == 9999:
        return True, cap
    return apps_this_month < cap, cap
