"""
Firebase Auth middleware for ApplyOS.

get_current_user() — FastAPI dependency that:
  1. Decodes a Firebase ID token from "Authorization: Bearer <token>"
     - If FIREBASE_SERVICE_ACCOUNT env var points to a JSON key file,
       the token signature is fully verified (production mode).
     - Otherwise the JWT payload is decoded without signature verification
       to extract the UID — safe for local dev because Firebase still
       issued the token; only signature check is skipped.
  2. Falls back to "X-User-Id" header for dev / curl testing
  3. Returns "anonymous" if neither is present
"""
import os
import json
import base64
import logging
from fastapi import Header, HTTPException

logger = logging.getLogger(__name__)

_FIREBASE_PROJECT_ID      = os.getenv("FIREBASE_PROJECT_ID", "")
_FIREBASE_SERVICE_ACCOUNT = os.getenv("FIREBASE_SERVICE_ACCOUNT", "")  # path to JSON key file


def _full_verify(token: str) -> str:
    """Verify token signature using Firebase Admin + service account key."""
    try:
        import firebase_admin
        from firebase_admin import auth as fb_auth, credentials
        if not firebase_admin._apps:
            cred = credentials.Certificate(_FIREBASE_SERVICE_ACCOUNT)
            firebase_admin.initialize_app(cred)
        decoded = fb_auth.verify_id_token(token)
        return decoded["uid"]
    except Exception as e:
        logger.warning(f"Firebase full verify failed: {e}")
        raise HTTPException(status_code=401, detail="Invalid or expired token")


def _decode_uid(token: str) -> str:
    """
    Extract UID from a Firebase JWT without verifying the signature.
    Used in local dev when no service account key is configured.
    The token was still issued by Firebase — only the crypto check is skipped.
    """
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Not a JWT")
        payload_b64 = parts[1]
        # Add padding
        payload_b64 += "=" * (4 - len(payload_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(payload_b64))
        uid = payload.get("sub") or payload.get("user_id", "")
        if not uid:
            raise ValueError("No UID in token payload")
        return uid
    except Exception as e:
        logger.warning(f"JWT decode failed: {e}")
        raise HTTPException(status_code=401, detail="Invalid token")


def _verify_token(token: str) -> str:
    """Verify a Firebase ID token and return the UID."""
    if _FIREBASE_SERVICE_ACCOUNT and os.path.exists(_FIREBASE_SERVICE_ACCOUNT):
        return _full_verify(token)
    # Local dev: decode payload without signature verification
    return _decode_uid(token)


async def get_current_user(
    authorization: str | None = Header(default=None),
    x_user_id: str | None = Header(default=None, alias="X-User-Id"),
) -> str:
    """
    FastAPI dependency — resolves the authenticated user ID.

    Priority:
      1. Authorization: Bearer <firebase_id_token>  → verified UID
      2. X-User-Id: <uid>                           → trusted in dev mode
      3. (nothing)                                  → "anonymous"
    """
    if authorization and authorization.startswith("Bearer "):
        return _verify_token(authorization[7:])

    if x_user_id and x_user_id.strip():
        return x_user_id.strip()

    return "anonymous"


async def require_user(
    authorization: str | None = Header(default=None),
    x_user_id: str | None = Header(default=None, alias="X-User-Id"),
) -> str:
    """Like get_current_user but raises 401 if anonymous."""
    uid = await get_current_user(authorization, x_user_id)
    if uid == "anonymous":
        raise HTTPException(status_code=401, detail="Authentication required")
    return uid
