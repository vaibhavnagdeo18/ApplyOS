"""
Daily run scheduler using APScheduler.
Config is persisted to schedule.json so it survives backend restarts.
On startup, any missed scheduled run is triggered immediately as a catch-up.
Profile is saved alongside schedule config so automated runs use real scoring.
"""
import asyncio
import json
import logging
import re
import os
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

logger = logging.getLogger(__name__)
router = APIRouter()

SCHEDULE_FILE = Path(__file__).parent.parent / "schedule.json"
SCHEDULED_RESULTS_FILE = Path(__file__).parent.parent / "scheduled_results.json"

# APScheduler instance — initialized lazily
_scheduler = None
_scheduled_job = None


# ── Persistence ─────────────────────────────────────────────────────────────

def _load_config() -> dict:
    try:
        if SCHEDULE_FILE.exists():
            return json.loads(SCHEDULE_FILE.read_text())
    except Exception as e:
        logger.warning(f"Failed to load schedule.json: {e}")
    return {
        "enabled": False,
        "time": "09:00",
        "platform": "ycombinator",
        "query": "",
        "profile": {},      # persisted so automated runs can score correctly
        "last_run": None,
        "last_run_jobs": None,
        "next_run": None,
    }


def _save_config(cfg: dict):
    try:
        SCHEDULE_FILE.write_text(json.dumps(cfg, indent=2, default=str))
    except Exception as e:
        logger.warning(f"Failed to save schedule.json: {e}")


# ── Scheduler logic ──────────────────────────────────────────────────────────

def _get_scheduler():
    global _scheduler
    if _scheduler is None:
        try:
            from apscheduler.schedulers.background import BackgroundScheduler
            _scheduler = BackgroundScheduler()
            _scheduler.start()
            logger.info("APScheduler started")
        except ImportError:
            logger.warning("APScheduler not installed — scheduled runs disabled. Install with: pip install APScheduler==3.10.4")
    return _scheduler


def _compute_next_run(time_str: str) -> str:
    """Given 'HH:MM', compute the next occurrence as ISO string."""
    now = datetime.now()
    hour, minute = map(int, time_str.split(":"))
    candidate = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if candidate <= now:
        candidate += timedelta(days=1)
    return candidate.isoformat()


def _run_scheduled_job():
    """
    Triggered by APScheduler — always reloads config fresh so updates take effect.
    Uses the profile saved at schedule-setup time for accurate AI scoring.
    """
    # Always reload config so stale args never cause issues
    cfg = _load_config()
    logger.info(f"Running scheduled job: platform={cfg['platform']}, query={cfg['query']}")
    try:
        import main as app_main

        # Use the profile that was saved when the schedule was configured
        profile_raw = cfg.get("profile") or {}
        if not profile_raw:
            logger.warning("Scheduled run has no saved profile — scores will be generic")

        # Create an isolated session for this scheduled run
        run_id, _ = app_main.create_session()

        async def _async_run():
            await app_main._run_agent_background(
                run_id=run_id,
                platform=cfg.get("platform", "ycombinator"),
                search_query=cfg.get("query", "AI intern"),
                profile=profile_raw,
            )

        loop = asyncio.new_event_loop()
        try:
            loop.run_until_complete(_async_run())
        finally:
            loop.close()

        # Retrieve results from the session
        state = app_main.get_session(run_id)
        jobs = state.get("jobs", [])

        # Update last_run in config
        current_cfg = _load_config()
        current_cfg["last_run"] = datetime.now().isoformat()
        current_cfg["last_run_jobs"] = len(jobs)
        current_cfg["next_run"] = _compute_next_run(current_cfg["time"])
        _save_config(current_cfg)

        # Persist job results so Dashboard can display them on next visit
        try:
            SCHEDULED_RESULTS_FILE.write_text(json.dumps({
                "run_at": current_cfg["last_run"],
                "platform": cfg.get("platform", "ycombinator"),
                "query": cfg.get("query", ""),
                "jobs": jobs,
            }, indent=2, default=str))
        except Exception as e:
            logger.warning(f"Failed to save scheduled results: {e}")

        logger.info(f"Scheduled job complete — {len(jobs)} jobs found")

    except Exception as e:
        logger.error(f"Scheduled job error: {e}")


def _reschedule(cfg: dict):
    """Cancel existing APScheduler job and create a new one based on cfg."""
    global _scheduled_job
    scheduler = _get_scheduler()
    if scheduler is None:
        return

    # Remove existing job
    if _scheduled_job:
        try:
            _scheduled_job.remove()
        except Exception:
            pass
        _scheduled_job = None

    if not cfg.get("enabled"):
        return

    try:
        hour, minute = map(int, cfg["time"].split(":"))
        from apscheduler.triggers.cron import CronTrigger
        _scheduled_job = scheduler.add_job(
            _run_scheduled_job,
            trigger=CronTrigger(hour=hour, minute=minute),
            # No args — _run_scheduled_job reloads config fresh each time
            id="daily_run",
            replace_existing=True,
            misfire_grace_time=3600,  # Allow up to 1h late
            coalesce=True,
        )
        logger.info(f"Scheduled daily run at {cfg['time']}")
    except Exception as e:
        logger.error(f"Failed to schedule job: {e}")


def _check_missed_run(cfg: dict):
    """On startup, if the last run was more than 24h ago and enabled, trigger immediately."""
    if not cfg.get("enabled") or not cfg.get("time"):
        return
    last_run = cfg.get("last_run")
    if last_run:
        last_dt = datetime.fromisoformat(last_run)
        if (datetime.now() - last_dt).total_seconds() < 23 * 3600:
            return  # Last run was recent enough
    # Check if scheduled time has already passed today
    hour, minute = map(int, cfg["time"].split(":"))
    scheduled_today = datetime.now().replace(hour=hour, minute=minute, second=0, microsecond=0)
    if datetime.now() >= scheduled_today:
        logger.info("Missed scheduled run detected — triggering catch-up")
        import threading
        t = threading.Thread(target=_run_scheduled_job, daemon=True)
        t.start()


# ── Startup init (called from main.py) ──────────────────────────────────────

def init_scheduler():
    """Call this from main.py on startup to restore saved schedule."""
    cfg = _load_config()
    if cfg.get("enabled"):
        _reschedule(cfg)
        _check_missed_run(cfg)
        logger.info(f"Schedule restored: daily at {cfg['time']} on {cfg['platform']}")
    else:
        logger.info("No active schedule found")


# ── API endpoints ────────────────────────────────────────────────────────────

class ScheduleRequest(BaseModel):
    enabled: bool
    time: str = "09:00"
    platform: str = "ycombinator"
    query: str = ""
    profile: Optional[dict] = None  # user profile saved so scheduled runs can score accurately


@router.get("/schedule")
def get_schedule():
    cfg = _load_config()
    # Recompute next_run if enabled
    if cfg.get("enabled") and cfg.get("time"):
        cfg["next_run"] = _compute_next_run(cfg["time"])
    return cfg


@router.get("/scheduled-results")
def get_scheduled_results():
    """Return the jobs found in the last scheduled run."""
    try:
        if SCHEDULED_RESULTS_FILE.exists():
            data = json.loads(SCHEDULED_RESULTS_FILE.read_text())
            return data
    except Exception as e:
        logger.warning(f"Failed to read scheduled results: {e}")
    return {"run_at": None, "platform": "", "query": "", "jobs": []}


@router.post("/schedule")
def set_schedule(request: ScheduleRequest):
    # Validate time format strictly before touching anything
    if not re.match(r"^([01]\d|2[0-3]):[0-5]\d$", request.time):
        raise HTTPException(
            status_code=400,
            detail="time must be in HH:MM 24-hour format (e.g. '09:00', '14:30')"
        )

    cfg = _load_config()
    cfg["enabled"] = request.enabled
    cfg["time"] = request.time
    cfg["platform"] = request.platform
    cfg["query"] = request.query
    # Persist profile so scheduled runs have context for accurate scoring
    if request.profile:
        cfg["profile"] = request.profile

    if request.enabled and request.time:
        cfg["next_run"] = _compute_next_run(request.time)
    else:
        cfg["next_run"] = None

    _save_config(cfg)
    _reschedule(cfg)

    logger.info(f"Schedule updated: enabled={request.enabled}, time={request.time}, platform={request.platform}")
    return cfg
