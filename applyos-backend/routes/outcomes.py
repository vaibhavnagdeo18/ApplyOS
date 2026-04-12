"""
Outcome Feedback Loop + Human Correction Loop API.
Also serves the Admin Performance Dashboard (GET /api/admin/metrics).

Endpoints:
  POST /api/outcomes               — log interview/rejection/ghost outcome
  GET  /api/outcomes               — get outcomes + stats for current user
  POST /api/corrections            — log user override of agent recommendation
  GET  /api/corrections/stats      — override rate by week (declining chart)
  GET  /api/admin/metrics          — internal metrics (pitch slide 4)
  GET  /api/costs                  — per-user cost breakdown
  GET  /api/retry-queue            — jobs that failed to apply, pending retry
"""
import os
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from typing import Optional
from middleware.auth import get_current_user

router = APIRouter()


# ── Pydantic models ───────────────────────────────────────────────────────────

class OutcomeRequest(BaseModel):
    job_url:           str
    company:           str
    title:             str
    outcome:           str   # "interview" | "rejected" | "ghosted" | "no_response"
    days_to_response:  int   = 0
    score:             int   = 0


class CorrectionRequest(BaseModel):
    job_url:          str
    company:          str
    title:            str
    original_verdict: str    # "flag" | "apply" | "skip"
    user_decision:    str    # "approved" | "dismissed"
    score:            int    = 0


# ── Outcome endpoints ─────────────────────────────────────────────────────────

@router.post("/outcomes")
async def log_outcome(
    req: OutcomeRequest,
    user_id: str = Depends(get_current_user),
):
    """Record an interview / rejection / ghost outcome for a job."""
    from utils.outcomes import log_outcome as _log
    record = _log(
        user_id=user_id,
        job_url=req.job_url,
        company=req.company,
        title=req.title,
        outcome=req.outcome,
        days_to_response=req.days_to_response,
        score=req.score,
    )
    return {"ok": True, "record": record}


@router.get("/outcomes")
async def get_outcomes(
    user_id: str = Depends(get_current_user),
):
    """Return all outcomes and aggregate stats for the current user."""
    from utils.outcomes import get_outcomes as _get, get_outcome_stats
    return {
        "outcomes": _get(user_id),
        "stats":    get_outcome_stats(user_id),
    }


# ── Correction endpoints ──────────────────────────────────────────────────────

@router.post("/corrections")
async def log_correction(
    req: CorrectionRequest,
    user_id: str = Depends(get_current_user),
):
    """Record a user override — approved a flagged job or dismissed a recommended one."""
    from utils.outcomes import log_correction as _log
    record = _log(
        user_id=user_id,
        job_url=req.job_url,
        company=req.company,
        title=req.title,
        original_verdict=req.original_verdict,
        user_decision=req.user_decision,
        score=req.score,
    )
    return {"ok": True, "record": record}


@router.get("/corrections/stats")
async def get_correction_stats(
    user_id: str = Depends(get_current_user),
):
    """Override rate by week — used for the 'declining week-over-week' investor chart."""
    from utils.outcomes import get_correction_stats as _get
    return _get(user_id)


# ── Admin performance dashboard ───────────────────────────────────────────────

@router.get("/admin/metrics")
async def get_admin_metrics(x_internal_key: str = Header(default="", alias="X-Internal-Key")):
    expected = os.getenv("INTERNAL_KEY", "")
    if not expected or x_internal_key != expected:
        raise HTTPException(status_code=403, detail="Forbidden")
    """
    Internal metrics dashboard — powers pitch deck Slide 4.

    Shows: task completion rate, failure type breakdown, applications stats,
    aggregate correction override rate, cost-per-application.
    """
    from main import _agent_sessions
    from utils.cost_tracker import get_all_cost_stats
    from utils.outcomes import _corrections  # type: ignore[attr-defined]

    all_sessions = list(_agent_sessions.values())
    total_runs   = len(all_sessions)
    completed    = sum(1 for s in all_sessions if s.get("status") == "completed")
    failed       = sum(1 for s in all_sessions if s.get("status") == "failed")
    paused       = sum(1 for s in all_sessions if s.get("status") == "paused")

    # Failure type breakdown
    failure_types: dict[str, int] = {}
    for s in all_sessions:
        ft = s.get("failure_type")
        if ft:
            failure_types[ft] = failure_types.get(ft, 0) + 1

    # Application totals
    total_applied  = sum(s.get("applications_sent",    0) for s in all_sessions)
    total_flagged  = sum(s.get("applications_flagged", 0) for s in all_sessions)
    total_skipped  = sum(s.get("applications_skipped", 0) for s in all_sessions)
    total_jobs     = sum(s.get("jobs_found",           0) for s in all_sessions)

    # Unique active users
    active_users = len(set(s.get("user_id") for s in all_sessions if s.get("user_id") != "anonymous"))

    # All corrections across all users
    all_corrections: list = []
    with __import__("threading").Lock():
        pass  # _corrections is accessed via the module directly
    for user_corrections in _corrections.values():
        all_corrections.extend(user_corrections)

    total_corrections = len(all_corrections)
    approved   = sum(1 for c in all_corrections if c.get("user_decision") == "approved")
    dismissed  = sum(1 for c in all_corrections if c.get("user_decision") == "dismissed")

    cost_stats = get_all_cost_stats()

    return {
        "runs": {
            "total":            total_runs,
            "completed":        completed,
            "failed":           failed,
            "paused":           paused,
            "completion_rate":  round(completed / total_runs * 100) if total_runs > 0 else None,
        },
        "applications": {
            "total_jobs_found": total_jobs,
            "total_applied":    total_applied,
            "total_flagged":    total_flagged,
            "total_skipped":    total_skipped,
            "apply_rate":       round(total_applied / total_jobs * 100) if total_jobs > 0 else None,
        },
        "failure_types":   failure_types,
        "active_users":    active_users,
        "corrections": {
            "total":          total_corrections,
            "approved":       approved,
            "dismissed":      dismissed,
        },
        "costs":           cost_stats,
    }


# ── Per-user cost summary ─────────────────────────────────────────────────────

@router.get("/costs")
async def get_user_costs(
    user_id: str = Depends(get_current_user),
):
    """Cost breakdown for the current user's runs."""
    from utils.cost_tracker import get_user_cost_stats
    return get_user_cost_stats(user_id)


# ── Self-healing retry queue ──────────────────────────────────────────────────

@router.get("/retry-queue")
async def get_retry_queue(
    user_id: str = Depends(get_current_user),
):
    """
    Jobs that failed during an apply attempt and are pending retry.
    The frontend can show these in the Dashboard as "Retry N jobs from last run."
    """
    from main import _agent_sessions
    retry_jobs = []
    for state in _agent_sessions.values():
        if state.get("user_id") != user_id:
            continue
        for job in state.get("jobs", []):
            err = job.get("error_reason", "")
            if err and err not in ("Agent paused by user", "Daily application limit reached"):
                retry_jobs.append({
                    "title":      job.get("title"),
                    "company":    job.get("company"),
                    "url":        job.get("url"),
                    "score":      job.get("score"),
                    "error":      err,
                    "platform":   job.get("platform"),
                    "run_id":     state.get("run_id"),
                    "failed_at":  state.get("completed_at"),
                })
    return {"retry_queue": retry_jobs, "count": len(retry_jobs)}
