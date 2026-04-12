"""
Outcome Feedback Loop + Human Correction Loop storage.

Outcomes  — interview / rejected / ghosted / no_response per job application.
            Powers the "score > 80 → 2.3× interview rate" chart for investors.

Corrections — every user override of the agent's recommendation.
              Powers the "override rate declining week-over-week" chart.

Both persist in-memory with thread-safe access.

Firestore migration path (drop-in):
  Replace _outcomes / _corrections dicts with Firestore collections:
    db.collection("outcomes").document(f"{user_id}:{job_url_hash}").set(record)
    db.collection("corrections").add(record)
"""
import hashlib
import threading
from collections import Counter, defaultdict
from datetime import datetime, timezone

_lock = threading.Lock()

# { user_id: [outcome_record, ...] }
_outcomes: dict[str, list] = {}

# { user_id: [correction_record, ...] }
_corrections: dict[str, list] = {}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _week_label() -> str:
    return datetime.now(timezone.utc).strftime("%Y-W%V")


# ── Outcomes ──────────────────────────────────────────────────────────────────

def log_outcome(
    user_id: str,
    job_url: str,
    company: str,
    title: str,
    outcome: str,            # "interview" | "rejected" | "ghosted" | "no_response"
    days_to_response: int = 0,
    score: int = 0,
    profile_hash: str = "",
) -> dict:
    """Record interview / rejection / ghost outcome for a job application."""
    record = {
        "job_url":           job_url,
        "company":           company.lower().strip(),
        "title":             title.lower().strip(),
        "outcome":           outcome,
        "days_to_response":  days_to_response,
        "score":             score,
        "profile_hash":      profile_hash,
        "logged_at":         _now(),
    }
    with _lock:
        if user_id not in _outcomes:
            _outcomes[user_id] = []
        # Upsert by job_url — one outcome per job per user
        idx = next((i for i, r in enumerate(_outcomes[user_id]) if r["job_url"] == job_url), -1)
        if idx >= 0:
            _outcomes[user_id][idx] = record
        else:
            _outcomes[user_id].append(record)
    return record


def get_outcomes(user_id: str) -> list:
    with _lock:
        return list(_outcomes.get(user_id, []))


def get_outcome_stats(user_id: str) -> dict:
    """
    Aggregate outcome stats used for the pitch deck:
    - interview_rate (%)
    - outcome breakdown
    - avg score per outcome bucket (shows score > 80 → higher interview rate)
    - score_band_interview_rate table
    """
    outcomes = get_outcomes(user_id)
    if not outcomes:
        return {"total": 0, "interview_rate": None, "by_outcome": {}, "avg_score_by_outcome": {}, "score_bands": []}

    total = len(outcomes)
    by_outcome = dict(Counter(r["outcome"] for r in outcomes))
    interviews = by_outcome.get("interview", 0)

    # Average score for each outcome bucket
    score_by_outcome: dict[str, list] = defaultdict(list)
    for r in outcomes:
        score_by_outcome[r["outcome"]].append(r.get("score", 0))
    avg_score = {k: round(sum(v) / len(v)) for k, v in score_by_outcome.items()}

    return {
        "total":                total,
        "interview_rate":       round(interviews / total * 100) if total > 0 else None,
        "by_outcome":           by_outcome,
        "avg_score_by_outcome": avg_score,
        "score_bands":          _score_band_interview_rates(outcomes),
    }


def _score_band_interview_rates(outcomes: list) -> list:
    """Score-band → interview rate table (investor slide data)."""
    bands = [
        {"label": "< 60",   "min": 0,   "max": 60},
        {"label": "60–74",  "min": 60,  "max": 75},
        {"label": "75–84",  "min": 75,  "max": 85},
        {"label": "85–100", "min": 85,  "max": 101},
    ]
    for band in bands:
        in_band    = [r for r in outcomes if band["min"] <= r.get("score", 0) < band["max"]]
        interviews = sum(1 for r in in_band if r["outcome"] == "interview")
        band["total"]          = len(in_band)
        band["interviews"]     = interviews
        band["interview_rate"] = round(interviews / len(in_band) * 100) if in_band else None
    return bands


# ── Corrections ───────────────────────────────────────────────────────────────

def log_correction(
    user_id: str,
    job_url: str,
    company: str,
    title: str,
    original_verdict: str,   # "flag" | "apply" | "skip"
    user_decision: str,      # "approved" | "dismissed"
    score: int = 0,
) -> dict:
    """Record a user override of the agent's recommendation."""
    record = {
        "job_url":          job_url,
        "company":          company.lower().strip(),
        "title":            title.lower().strip(),
        "original_verdict": original_verdict,
        "user_decision":    user_decision,
        "score":            score,
        "logged_at":        _now(),
        "week":             _week_label(),
    }
    with _lock:
        if user_id not in _corrections:
            _corrections[user_id] = []
        _corrections[user_id].append(record)
    return record


def get_corrections(user_id: str) -> list:
    with _lock:
        return list(_corrections.get(user_id, []))


def get_correction_stats(user_id: str) -> dict:
    """
    Override rate per week — the 'declining week-over-week' chart for investors.
    """
    corrections = get_corrections(user_id)
    if not corrections:
        return {"total_corrections": 0, "by_week": [], "by_decision": {}}

    by_week: dict[str, int] = defaultdict(int)
    for r in corrections:
        by_week[r.get("week", "unknown")] += 1

    sorted_weeks = [{"week": w, "corrections": c} for w, c in sorted(by_week.items())]

    return {
        "total_corrections": len(corrections),
        "by_week":           sorted_weeks,
        "by_decision":       dict(Counter(r["user_decision"] for r in corrections)),
    }


def get_preference_signals(user_id: str) -> dict:
    """
    Derive preference signals from at least 5 corrections for use in Layer-4 scoring.
    Returns: companies user tends to approve, companies user dismisses, avg approved score.
    """
    corrections = get_corrections(user_id)
    if len(corrections) < 5:
        return {}

    approved  = [r for r in corrections if r["user_decision"] == "approved"]
    dismissed = [r for r in corrections if r["user_decision"] == "dismissed"]

    approved_companies  = set(r["company"] for r in approved)
    dismissed_companies = set(r["company"] for r in dismissed)

    avg_approved_score = (
        round(sum(r.get("score", 0) for r in approved) / len(approved))
        if approved else 0
    )

    return {
        "approved_companies":   list(approved_companies - dismissed_companies),
        "dismissed_companies":  list(dismissed_companies - approved_companies),
        "avg_approved_score":   avg_approved_score,
        "total_corrections":    len(corrections),
    }
