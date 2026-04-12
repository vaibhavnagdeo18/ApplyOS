"""
Agent routes — run browser agent, poll status.
All heavy lifting is delegated to run_agent_browse().
"""
import os
import json
import logging
import asyncio
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from middleware.auth import get_current_user
from dotenv import load_dotenv

from models import AgentRunRequest, AgentRunResponse, UserControls

load_dotenv()
logger = logging.getLogger(__name__)

router = APIRouter()

TINYFISH_API_KEY = os.getenv("TINYFISH_API_KEY", "")
TINYFISH_URL = "https://agent.tinyfish.ai/v1/automation/run-sse"

# Mock mode: set AGENT_MOCK=true in .env to skip TinyFish calls (UI dev / tests)
AGENT_MOCK = os.getenv("AGENT_MOCK", "").lower() in ("true", "1", "yes")

# ── TinyFish result cache ─────────────────────────────────────────────────────
# Keyed by (platform, normalized_query). TTL: 30 minutes.
# Means the second search on the same query returns instantly.
import time as _time
_result_cache: dict[str, tuple[list, float]] = {}   # key → (jobs, expires_at)
_CACHE_TTL = 1800  # 30 minutes


def _cache_key(platform: str, query: str) -> str:
    return f"{platform}::{query.strip().lower()}"


def _get_cached(platform: str, query: str) -> list | None:
    key = _cache_key(platform, query)
    entry = _result_cache.get(key)
    if entry and _time.time() < entry[1]:
        return entry[0]
    return None


def _set_cached(platform: str, query: str, jobs: list):
    key = _cache_key(platform, query)
    _result_cache[key] = (jobs, _time.time() + _CACHE_TTL)


# ── Mock data ─────────────────────────────────────────────────────────────────

_MOCK_JOBS = [
    {
        "title": "Frontend Engineer Intern",
        "company": "Stripe",
        "location": "Remote",
        "salary": "₹60,000/month",
        "url": "https://stripe.com/jobs/mock-1",
        "description": "Build and improve Stripe's web infrastructure. Work with React, TypeScript, and modern CSS.",
        "tags": ["React", "TypeScript", "CSS", "GraphQL"],
        "applied": False,
    },
    {
        "title": "Full Stack Developer",
        "company": "Linear",
        "location": "Remote",
        "salary": "₹50,000/month",
        "url": "https://linear.app/jobs/mock-2",
        "description": "Work on Linear's core product. Strong React + Node.js skills needed.",
        "tags": ["React", "Node.js", "TypeScript", "PostgreSQL"],
        "applied": False,
    },
    {
        "title": "iOS Engineer",
        "company": "Robinhood",
        "location": "Bangalore",
        "salary": "₹40,000/month",
        "url": "https://robinhood.com/jobs/mock-3",
        "description": "Build new features in the Robinhood iOS app. Swift/SwiftUI required.",
        "tags": ["Swift", "SwiftUI", "iOS", "Xcode"],
        "applied": False,
    },
    {
        "title": "Frontend Platform Engineer",
        "company": "Vercel",
        "location": "Remote",
        "salary": "₹80,000/month",
        "url": "https://vercel.com/jobs/mock-4",
        "description": "Work on Vercel's infrastructure and dashboard. Next.js, React, TypeScript.",
        "tags": ["Next.js", "React", "TypeScript", "Go"],
        "applied": False,
    },
    {
        "title": "Staff Software Engineer",
        "company": "Amazon",
        "location": "Seattle, USA",
        "salary": "$200,000/year",
        "url": "https://amazon.jobs/mock-5",
        "description": "Lead distributed systems work. Requires 8+ years experience.",
        "tags": ["Java", "AWS", "Distributed Systems", "Leadership"],
        "applied": False,
    },
]


# ── Score jobs in parallel ────────────────────────────────────────────────────

async def _score_jobs_parallel(cleaned_jobs: list, profile: dict,
                                use_hybrid: bool = True,
                                user_id: str = "",
                                run_id: str = "") -> list:
    """
    Score all jobs concurrently using a thread pool.
    Uses hybrid scorer (rules + LLM) when use_hybrid=True.
    Falls back to pure LLM scorer if hybrid import fails.
    Integrates cost tracking when run_id is provided.
    """
    loop = asyncio.get_event_loop()
    max_workers = min(len(cleaned_jobs), 5)

    def _score_one(job: dict) -> dict:
        try:
            if use_hybrid:
                from scoring.hybrid import score_job_hybrid
                result = score_job_hybrid(job, profile, user_id=user_id)
                job["score"]           = result.get("score", 0)
                job["reason"]          = result.get("reason", "")
                job["verdict"]         = result.get("verdict", "skip")
                job["missing_skills"]  = result.get("missing_skills", [])
                job["matching_skills"] = result.get("match_skills", [])
                job["score_breakdown"] = result.get("score_breakdown", {})
                job["urgency_signals"] = []
            else:
                from services.gemini_scorer import score_job
                result = score_job(job, profile)
                job.update({
                    "score":           result.get("score", 0),
                    "reason":          result.get("reason", ""),
                    "verdict":         result.get("verdict", "skip"),
                    "missing_skills":  result.get("missing_skills", []),
                    "matching_skills": result.get("matching_skills", []),
                    "urgency_signals": result.get("urgency_signals", []),
                    "score_breakdown": {},
                })
        except Exception as e:
            logger.warning(f"Scoring failed for job '{job.get('title', '?')}': {e}")
            job.update({"score": 0, "reason": "Scoring failed", "verdict": "skip",
                        "missing_skills": [], "matching_skills": [], "score_breakdown": {}})
        return job

    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        futures = [loop.run_in_executor(executor, _score_one, job) for job in cleaned_jobs]
        results = await asyncio.gather(*futures, return_exceptions=True)

    scored = []
    llm_calls = 0
    for i, result in enumerate(results):
        if isinstance(result, Exception):
            job = cleaned_jobs[i]
            job.update({"score": 0, "reason": "Scoring error", "verdict": "skip",
                        "missing_skills": [], "matching_skills": [], "score_breakdown": {}})
            scored.append(job)
        else:
            scored.append(result)
            # Count LLM calls: a job used the LLM layer if llm_semantic > 0
            sb = result.get("score_breakdown", {}) if isinstance(result, dict) else {}
            if isinstance(sb, dict) and sb.get("llm_semantic", 0) > 0:
                llm_calls += 1

    # Record cost for LLM scoring calls made in this batch
    if run_id and llm_calls > 0:
        try:
            from utils.cost_tracker import record_score_calls
            record_score_calls(run_id, llm_calls)
        except Exception:
            pass

    return scored


# ── Normalize raw job dict from TinyFish ─────────────────────────────────────

def _normalize_job(j: dict, platform: str = "") -> dict:
    tags = j.get("tags", [])
    if isinstance(tags, str):
        tags = [t.strip() for t in tags.split(",") if t.strip()]
    applied_val = j.get("applied", False)
    if isinstance(applied_val, str):
        applied_val = applied_val.lower() in ("true", "yes", "1")
    return {
        "title":       str(j.get("title") or j.get("role") or j.get("position") or "Unknown Role"),
        "company":     str(j.get("company") or j.get("company_name") or "Unknown"),
        "location":    str(j.get("location") or j.get("city") or "Remote"),
        "salary":      str(j.get("salary") or j.get("compensation") or j.get("stipend") or j.get("pay") or ""),
        "url":         str(j.get("url") or j.get("link") or j.get("href") or ""),
        "description": str(j.get("description") or j.get("summary") or j.get("about") or ""),
        "tags":        tags,
        "applied":     bool(applied_val),
        "platform":    platform or j.get("platform", ""),
    }


# ── Apply controls filtering ──────────────────────────────────────────────────

def _apply_controls_to_scored(jobs: list, controls: dict, state: dict,
                               user_id: str = "anonymous") -> list:
    """
    Post-scoring: enforce auto_apply, confidence_threshold, daily limit, and pause.
    Re-fetches controls from server store per iteration so pause/threshold changes
    made mid-run take effect immediately.
    """
    from routes.controls import get_controls
    from utils.idempotency import get_today_application_count

    # Re-fetch live controls (catches pause toggle / threshold changes mid-run)
    live_controls = get_controls(user_id)
    # Merge: request-time controls are overridden by any live server-side changes
    merged = {**controls, **{k: v for k, v in live_controls.items() if v is not None}}

    if merged.get("paused"):
        logger.info(f"[controls] Agent paused for user {user_id} — skipping all applies")
        for job in jobs:
            job["verdict"] = "skip"
            job["error_reason"] = "Agent paused by user"
        state["applications_sent"]    = 0
        state["applications_flagged"] = 0
        state["applications_skipped"] = len(jobs)
        if state:
            state["status"] = "paused"
        return jobs

    threshold  = int(merged.get("confidence_threshold") or 70)
    auto_apply = bool(merged.get("auto_apply", False))
    daily_limit = int(merged.get("daily_limit") or 10)

    applied_today = get_today_application_count(user_id)
    applied = flagged = skipped = 0

    for job in jobs:
        score = job.get("score", 0)

        # Check daily limit before each potential apply
        if applied_today + applied >= daily_limit:
            job["verdict"] = "skip"
            job["error_reason"] = "Daily application limit reached"
            skipped += 1
            continue

        if score >= threshold:
            job["verdict"] = "apply" if auto_apply else "flag"
            if auto_apply:
                applied += 1
            else:
                flagged += 1
        elif score >= max(40, threshold - 20):
            job["verdict"] = "flag"
            flagged += 1
        else:
            job["verdict"] = "skip"
            skipped += 1

    state["applications_sent"]    = applied
    state["applications_flagged"] = flagged
    state["applications_skipped"] = skipped

    if applied_today + applied >= daily_limit:
        state["status"] = "daily_limit_reached"
        from main import add_activity as _add_activity
        _add_activity(state, ">", f"Daily limit of {daily_limit} applications reached")
        logger.info(f"[controls] daily_limit.reached user={user_id} limit={daily_limit}")

    return jobs


# ── Core browse function ──────────────────────────────────────────────────────

async def run_agent_browse(
    platform: str,
    search_query: str,
    profile: dict,
    mode: str = "search",
    credential: dict | None = None,
    status_callback=None,
    state: dict | None = None,
    controls: dict | None = None,
    user_id: str = "anonymous",
):
    """
    Core: runs TinyFish browser agent (or mock), streams events, extracts + scores jobs.
    Now uses platform abstraction layer and hybrid scoring.
    """
    from platforms import get_platform

    if controls is None:
        controls = {}

    # Init cost tracking for this run
    run_id = state.get("run_id", "") if state else ""
    if run_id:
        try:
            from utils.cost_tracker import init_run_cost
            init_run_cost(run_id, user_id, platform)
        except Exception:
            pass

    plat = get_platform(platform)
    target_url = plat.start_url()

    # Build goal using platform adapter
    location = (profile.get("locations") or ["Remote"])[0] if profile else "Remote"
    if mode == "apply" and credential:
        cover_letter = ""  # generated per-job in apply mode
        goal = plat.apply_goal("", profile, cover_letter, credential)
    else:
        goal = plat.browse_goal(search_query, location, profile or {})

    if state:
        state["status"] = "browsing"
        state["message"] = f"Browsing {plat.name}..."
        from main import add_activity
        add_activity(state, ">", f"Browsing {plat.name} for '{search_query}'")

    # ── Mock mode (no TinyFish call) ──────────────────────────────────────────
    if AGENT_MOCK:
        logger.info("[agent] AGENT_MOCK=true — using mock job data")
        if status_callback:
            status_callback("Mock mode: using test job data", icon="·")
        await asyncio.sleep(1)

        cleaned_jobs = [_normalize_job(j, platform=platform) for j in _MOCK_JOBS]

        if status_callback:
            status_callback(f"Scoring {len(cleaned_jobs)} jobs with AI...", icon=">")
        if state:
            state["status"] = "scoring"
            state["jobs_found"] = len(cleaned_jobs)

        scored_jobs = await _score_jobs_parallel(
            cleaned_jobs, profile or {}, user_id=user_id, run_id=run_id)
        scored_jobs.sort(key=lambda x: x.get("score", 0), reverse=True)

        if controls:
            scored_jobs = _apply_controls_to_scored(scored_jobs, controls, state or {}, user_id=user_id)

        # Add activity entries for each scored job
        if state:
            from main import add_activity as _add_activity
            for job in scored_jobs:
                score = job.get("score", 0)
                verdict = job.get("verdict", "skip")
                icon = "+" if verdict == "apply" else ("-" if verdict == "flag" else "·")
                _add_activity(
                    state, icon,
                    f"{job.get('company')} — {job.get('title')} — Score: {score}",
                    job.get("reason", ""),
                )
            if state.get("status") not in ("paused", "daily_limit_reached"):
                state["status"] = "completed"
            state["completed_at"] = datetime.now(timezone.utc).isoformat()
            _add_activity(state, ">",
                f"Run complete. {state.get('applications_sent', 0)} applied, "
                f"{state.get('applications_flagged', 0)} flagged, "
                f"{state.get('applications_skipped', 0)} skipped."
            )

        # Finalize cost record
        if run_id:
            try:
                from utils.cost_tracker import finalize_run_cost
                finalize_run_cost(run_id, len(cleaned_jobs), len(scored_jobs))
            except Exception:
                pass

        if status_callback:
            status_callback("Extraction complete", jobs=scored_jobs, icon=">")
        return

    # ── Cache check (search mode only) ───────────────────────────────────────
    if mode == "search":
        cached = _get_cached(platform, search_query)
        if cached:
            logger.info(f"[cache] hit for {platform}::{search_query} — {len(cached)} jobs")
            if status_callback:
                status_callback(f"Loaded {len(cached)} cached jobs — scoring...", icon=">")
            if state:
                state["status"] = "scoring"
                state["jobs_found"] = len(cached)

            scored_jobs = await _score_jobs_parallel(cached, profile or {}, user_id=user_id, run_id=run_id)
            scored_jobs.sort(key=lambda x: x.get("score", 0), reverse=True)
            if controls:
                scored_jobs = _apply_controls_to_scored(scored_jobs, controls, state or {}, user_id=user_id)

            if state:
                from main import add_activity as _add_activity
                for job in scored_jobs:
                    score = job.get("score", 0)
                    verdict = job.get("verdict", "skip")
                    icon = "+" if verdict == "apply" else ("-" if verdict == "flag" else "·")
                    _add_activity(state, icon,
                        f"{job.get('company')} — {job.get('title')} — Score: {score}",
                        job.get("reason", ""))
                if state.get("status") not in ("paused", "daily_limit_reached"):
                    state["status"] = "completed"
                state["completed_at"] = datetime.now(timezone.utc).isoformat()
                _add_activity(state, ">", f"Run complete (cached). {state.get('applications_sent',0)} applied, "
                    f"{state.get('applications_flagged',0)} flagged, {state.get('applications_skipped',0)} skipped.")
            if status_callback:
                status_callback("Extraction complete", jobs=scored_jobs, icon=">")
            return

    # ── Live TinyFish call ────────────────────────────────────────────────────
    if not TINYFISH_API_KEY:
        msg = "TINYFISH_API_KEY not set in .env"
        if status_callback:
            status_callback(msg, error=msg)
        return

    request_body = {"url": target_url, "goal": goal, "browser_profile": "lite"}
    timeout = httpx.Timeout(connect=60.0, read=420.0, write=60.0, pool=60.0)

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream(
                "POST",
                TINYFISH_URL,
                headers={
                    "X-API-Key":    TINYFISH_API_KEY,
                    "Content-Type": "application/json",
                    "Accept":       "text/event-stream",
                },
                json=request_body
            ) as response:
                if response.status_code != 200:
                    body = await response.aread()
                    raise Exception(f"TinyFish HTTP {response.status_code}: {body.decode()}")

                async for line in response.aiter_lines():
                    if not line.strip() or not line.startswith("data: "):
                        continue

                    data = line[6:].strip()
                    if not data or data == "[DONE]":
                        continue

                    try:
                        event = json.loads(data)
                        event_type = event.get("type", "")

                        if event_type == "STREAMING_URL":
                            url = event.get("streaming_url") or event.get("streamingUrl")
                            if url and status_callback:
                                status_callback("Live stream connected", streaming_url=url, icon=">")

                        elif event_type == "COMPLETE":
                            result = event.get("result", {})
                            logger.info("TinyFish COMPLETE received")

                            raw_jobs = plat.parse_jobs(result)

                            if not raw_jobs:
                                logger.warning("No jobs extracted from TinyFish result")
                                if status_callback:
                                    status_callback("No jobs found — try a different query",
                                                    jobs=[], icon="·")
                                break

                            cleaned_jobs = [_normalize_job(j, platform=platform) for j in raw_jobs if isinstance(j, dict)]

                            # Cache the raw cleaned jobs for 30 min
                            if mode == "search":
                                _set_cached(platform, search_query, cleaned_jobs)

                            if state:
                                state["status"] = "scoring"
                                state["jobs_found"] = len(cleaned_jobs)

                            if status_callback:
                                status_callback(f"Scoring {len(cleaned_jobs)} jobs with AI...", icon=">")

                            scored_jobs = await _score_jobs_parallel(
                                cleaned_jobs, profile or {}, user_id=user_id, run_id=run_id)
                            scored_jobs.sort(key=lambda x: x.get("score", 0), reverse=True)

                            if controls:
                                scored_jobs = _apply_controls_to_scored(
                                    scored_jobs, controls, state or {}, user_id=user_id)

                            # Activity log entries per job
                            if state:
                                from main import add_activity as _add_activity
                                for job in scored_jobs:
                                    score = job.get("score", 0)
                                    verdict = job.get("verdict", "skip")
                                    icon = "+" if verdict == "apply" else ("-" if verdict == "flag" else "·")
                                    _add_activity(
                                        state, icon,
                                        f"{job.get('company')} — {job.get('title')} — Score: {score}",
                                        job.get("reason", ""),
                                    )
                                if state.get("status") not in ("paused", "daily_limit_reached"):
                                    state["status"] = "completed"
                                state["completed_at"] = datetime.now(timezone.utc).isoformat()
                                _add_activity(
                                    state, ">",
                                    f"Run complete. {state.get('applications_sent', 0)} applied, "
                                    f"{state.get('applications_flagged', 0)} flagged, "
                                    f"{state.get('applications_skipped', 0)} skipped.",
                                )

                            # Finalize cost record
                            if run_id:
                                try:
                                    from utils.cost_tracker import finalize_run_cost
                                    finalize_run_cost(run_id, len(cleaned_jobs), len(scored_jobs))
                                except Exception:
                                    pass

                            if status_callback:
                                status_callback("Extraction complete", jobs=scored_jobs, icon=">")
                            break

                        elif event_type in ["FAILED", "CANCELLED", "ERROR"]:
                            err_msg = str(event.get("error") or event.get("message") or "Unknown error")
                            logger.error(f"TinyFish {event_type}: {err_msg}")
                            if state:
                                state["status"] = "failed"
                                state["error"] = err_msg
                                state["completed_at"] = datetime.now(timezone.utc).isoformat()
                                # Classify failure type for observability
                                err_lower = err_msg.lower()
                                if "captcha" in err_lower:
                                    state["failure_type"] = "captcha_detected"
                                elif "timeout" in err_lower:
                                    state["failure_type"] = "timeout"
                                elif "form" in err_lower or "application" in err_lower:
                                    state["failure_type"] = "form_not_found"
                                elif "json" in err_lower or "parse" in err_lower:
                                    state["failure_type"] = "json_parse_error"
                                elif "dom" in err_lower or "structure" in err_lower:
                                    state["failure_type"] = "dom_structure_changed"
                                else:
                                    state["failure_type"] = "unknown"
                                from main import add_activity as _add_activity
                                _add_activity(state, "x", f"Agent {event_type.lower()}", err_msg)
                            if status_callback:
                                status_callback(f"Run {event_type.lower()}", error=err_msg, icon="x")
                            break

                    except json.JSONDecodeError:
                        continue

    except Exception as e:
        logger.error(f"Agent browse error: {e}")
        if state:
            state["status"] = "failed"
            state["error"] = str(e)
            state["completed_at"] = datetime.now(timezone.utc).isoformat()
            err_lower = str(e).lower()
            if "captcha" in err_lower:
                state["failure_type"] = "captcha_detected"
            elif "timeout" in err_lower:
                state["failure_type"] = "timeout"
            elif "json" in err_lower or "parse" in err_lower:
                state["failure_type"] = "json_parse_error"
            else:
                state["failure_type"] = "unknown"
        if status_callback:
            status_callback("Error during agent run", error=str(e), icon="x")


# ── API endpoints ─────────────────────────────────────────────────────────────

@router.post("/run-agent", response_model=AgentRunResponse)
async def run_agent(
    request: AgentRunRequest,
    background_tasks: BackgroundTasks,
    user_id: str = Depends(get_current_user),
):
    from main import create_session, _run_agent_background

    # Check mock mode or API key
    if not TINYFISH_API_KEY and not AGENT_MOCK:
        raise HTTPException(status_code=500, detail="TINYFISH_API_KEY not set in .env file")

    # Auth token takes priority over request body user_id
    if user_id == "anonymous":
        user_id = request.user_id or "anonymous"

    # Check if user already has a run in progress
    from workers.executor import is_user_running
    if is_user_running(user_id) and user_id != "anonymous":
        raise HTTPException(status_code=409, detail="Agent is already running for this user")

    # Tier enforcement — check monthly app limit and platform access
    if user_id != "anonymous":
        from utils.tier import get_tier_limits, TIER_LIMITS
        from utils.idempotency import get_all_applied
        limits = get_tier_limits(user_id)
        monthly_cap = limits.get("monthly_apps", 5)
        allowed_platforms = limits.get("platforms", 1)

        # Check monthly cap
        if monthly_cap != 9999:
            apps_this_month = len(get_all_applied(user_id))
            if apps_this_month >= monthly_cap:
                raise HTTPException(
                    status_code=403,
                    detail=f"Monthly application limit of {monthly_cap} reached. Upgrade your plan to continue."
                )

        # Check platform access — enforce by index in platform list
        _PLATFORM_ORDER = ["internshala", "google", "ycombinator", "wellfound", "unstop", "linkedin"]
        platform_index = _PLATFORM_ORDER.index(request.platform.lower()) \
            if request.platform.lower() in _PLATFORM_ORDER else 0
        if platform_index >= allowed_platforms:
            raise HTTPException(
                status_code=403,
                detail=f"Your plan doesn't include access to {request.platform}. Upgrade to unlock more platforms."
            )

    run_id, _ = create_session(user_id)

    profile_dict    = request.profile.model_dump() if request.profile else {}
    credential_dict = request.credential.model_dump() if request.credential else None
    controls_dict   = request.controls.model_dump() if request.controls else {}

    background_tasks.add_task(
        _run_agent_background,
        run_id,
        request.platform,
        request.search_query,
        profile_dict,
        request.profile_text,
        request.mode,
        credential_dict,
        controls_dict,
        user_id,
    )

    return AgentRunResponse(streamingUrl="", runId=run_id, jobs=[], status="started")


@router.get("/stats")
async def get_stats(user_id: str = Depends(get_current_user)):
    """
    Aggregate stats for the current user.
    Used by StatsBar dashboard component.
    """
    from utils.idempotency import get_all_applied, get_today_application_count
    from main import _agent_sessions

    # Count applied from idempotency index
    applied_all = get_all_applied(user_id)
    applied_total = len(applied_all)
    applied_today = get_today_application_count(user_id)

    # Count flagged across active sessions
    flagged_total = 0
    for state in _agent_sessions.values():
        if state.get("user_id") == user_id:
            flagged_total += state.get("applications_flagged", 0)

    # Success rate: applied / (applied + failed) * 100
    failed_total = sum(
        1 for state in _agent_sessions.values()
        if state.get("user_id") == user_id and state.get("status") == "failed"
    )
    success_rate = (
        round(applied_total / (applied_total + failed_total) * 100)
        if (applied_total + failed_total) > 0 else None
    )

    return {
        "applied_total":  applied_total,
        "applied_today":  applied_today,
        "flagged_total":  flagged_total,
        "failed_total":   failed_total,
        "success_rate":   success_rate,
    }


@router.get("/run-status/{run_id}")
async def get_run_status(run_id: str, user_id: str = Depends(get_current_user)):
    from main import get_session
    state = get_session(run_id)
    if state.get("status") != "not_found" and state.get("user_id") != user_id:
        raise HTTPException(status_code=403, detail="Not authorised to view this run")
    return {
        "runId":                run_id,
        "status":               state.get("status", ""),
        "message":              state.get("message", ""),
        "streamingUrl":         state.get("streaming_url", ""),
        "jobsFound":            state.get("jobs_found", 0),
        "jobsScored":           state.get("jobs_scored", 0),
        "applicationsSent":     state.get("applications_sent", 0),
        "applicationsFlagged":  state.get("applications_flagged", 0),
        "applicationsSkipped":  state.get("applications_skipped", 0),
        "activityLog":          state.get("activity_log", []),
        "jobs":                 state.get("jobs", []),
        "error":                state.get("error"),
        "failureType":          state.get("failure_type"),
        "startedAt":            state.get("started_at", ""),
        "completedAt":          state.get("completed_at", ""),
    }
