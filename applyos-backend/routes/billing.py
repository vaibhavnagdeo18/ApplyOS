"""
Razorpay billing routes.

Endpoints:
  GET  /api/billing/tier              — current user's tier + limits
  POST /api/billing/order/{tier}      — create Razorpay order → returns {order_id, amount, currency, key_id}
  POST /api/billing/webhook           — Razorpay webhook (upgrades tier on payment.captured)

Gracefully degrades when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set:
order creation returns a 503 with a clear message so the rest of the app still works.

Pricing (INR):
  pro   — ₹1,599 / month
  power — ₹3,999 / month
"""
import os
import hmac
import hashlib
import logging
from fastapi import APIRouter, Depends, HTTPException, Request

from utils.tier import get_tier_limits, set_user_tier, Tier
from middleware.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter()

_KEY_ID     = os.getenv("RAZORPAY_KEY_ID", "")
_KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "")

# Amount in paise (INR smallest unit): 1 INR = 100 paise
_PRICES_PAISE = {
    "pro":   19900,    # ₹199 early adopter
    "power": 49900,    # ₹499 early adopter
}


def _get_razorpay():
    """Lazy-import razorpay so a missing package never breaks startup."""
    if not _KEY_ID or not _KEY_SECRET:
        raise HTTPException(
            status_code=503,
            detail="Billing not configured — set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env"
        )
    try:
        import razorpay
        return razorpay.Client(auth=(_KEY_ID, _KEY_SECRET))
    except ImportError:
        raise HTTPException(
            status_code=503,
            detail="razorpay package not installed — run: pip install razorpay"
        )


@router.get("/billing/tier")
async def get_tier(user_id: str = Depends(get_current_user)):
    """Returns the current user's tier and all limits."""
    return get_tier_limits(user_id)


@router.post("/billing/order/{tier}")
async def create_order(tier: str, user_id: str = Depends(get_current_user)):
    """
    Creates a Razorpay order for the requested tier.
    Returns { order_id, amount, currency, key_id } — frontend uses this to
    open the Razorpay checkout modal.
    """
    if tier not in ("pro", "power"):
        raise HTTPException(status_code=400, detail="tier must be 'pro' or 'power'")

    client = _get_razorpay()
    amount = _PRICES_PAISE[tier]

    try:
        order = client.order.create({
            "amount":   amount,
            "currency": "INR",
            "receipt":  f"{user_id}_{tier}",
            "notes": {
                "user_id": user_id,
                "tier":    tier,
            },
        })
        return {
            "order_id": order["id"],
            "amount":   order["amount"],
            "currency": order["currency"],
            "key_id":   _KEY_ID,
        }
    except Exception as e:
        logger.error(f"Razorpay order creation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/billing/webhook")
async def razorpay_webhook(request: Request):
    """
    Razorpay sends signed events here.
    On payment.captured → upgrade user tier.
    Register this URL in your Razorpay dashboard under Webhooks.

    Signature verification:
      HMAC-SHA256(raw_body, RAZORPAY_KEY_SECRET) == X-Razorpay-Signature header
    """
    payload = await request.body()
    sig = request.headers.get("x-razorpay-signature", "")

    if not _KEY_SECRET:
        raise HTTPException(status_code=503, detail="RAZORPAY_KEY_SECRET not set")

    # Verify signature
    expected = hmac.new(
        _KEY_SECRET.encode("utf-8"),
        payload,
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(expected, sig):
        logger.warning("Razorpay webhook signature mismatch")
        raise HTTPException(status_code=400, detail="Invalid signature")

    import json
    try:
        event = json.loads(payload)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON payload")

    event_type = event.get("event", "")

    if event_type == "payment.captured":
        payment = event.get("payload", {}).get("payment", {}).get("entity", {})
        notes   = payment.get("notes", {})
        user_id = notes.get("user_id", "")
        tier    = notes.get("tier", "")
        if user_id and tier in (Tier.PRO, Tier.POWER):
            set_user_tier(user_id, tier)
            logger.info(f"Tier upgraded: user={user_id} tier={tier}")

    elif event_type == "subscription.cancelled":
        payment = event.get("payload", {}).get("subscription", {}).get("entity", {})
        notes   = payment.get("notes", {})
        user_id = notes.get("user_id", "")
        if user_id:
            set_user_tier(user_id, Tier.FREE)
            logger.info(f"Tier downgraded to free: user={user_id}")

    return {"received": True}
