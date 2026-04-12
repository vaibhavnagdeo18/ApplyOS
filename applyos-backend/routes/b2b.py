"""
B2B Partnership routes — Bootcamp LOI (Letter of Intent) intake.

Provides:
  POST /api/b2b/loi   — submit a new LOI from a bootcamp partner
  GET  /api/b2b/lois  — list all submitted LOIs (admin view)

Storage: in-memory (matches existing pattern; swap for Firestore/Postgres before launch).
"""
import os
import threading
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel

router = APIRouter()

# ── In-memory store ──────────────────────────────────────────────────────────

_lois: list[dict] = []
_lock = threading.Lock()


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ── Models ────────────────────────────────────────────────────────────────────

class LOISubmission(BaseModel):
    bootcamp_name: str
    contact_name: str
    email: str          # intentionally plain str — EmailStr needs email-validator extra
    cohort_size: int
    notes: Optional[str] = ""
    website: Optional[str] = ""


# ── Routes ────────────────────────────────────────────────────────────────────

@router.post("/b2b/loi", status_code=201)
async def submit_loi(body: LOISubmission):
    """
    Bootcamp partner submits a Letter of Intent for free-tier access.
    Stored internally; triggers a manual review flow (email notifications
    can be wired via Resend when ready).
    """
    record = {
        "id":            str(uuid.uuid4()),
        "bootcamp_name": body.bootcamp_name.strip(),
        "contact_name":  body.contact_name.strip(),
        "email":         body.email.strip().lower(),
        "cohort_size":   body.cohort_size,
        "notes":         (body.notes or "").strip(),
        "website":       (body.website or "").strip(),
        "status":        "pending",   # pending | approved | rejected
        "submitted_at":  _now(),
    }
    with _lock:
        _lois.append(record)

    return {
        "success":    True,
        "id":         record["id"],
        "message":    "Thank you! We'll review your application and reach out within 48 hours.",
    }


@router.get("/b2b/lois")
async def list_lois(x_internal_key: str = Header(default="", alias="X-Internal-Key")):
    """Admin-only: list all submitted LOIs sorted newest-first."""
    expected = os.getenv("INTERNAL_KEY", "")
    if not expected or x_internal_key != expected:
        raise HTTPException(status_code=403, detail="Forbidden")
    with _lock:
        return {
            "lois":  sorted(_lois, key=lambda x: x["submitted_at"], reverse=True),
            "total": len(_lois),
        }
