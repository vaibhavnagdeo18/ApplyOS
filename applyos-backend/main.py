import uuid as _uuid
import os
from datetime import datetime, timezone
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

# ── Structured logger ─────────────────────────────────────────────────────────
from utils.logger import logger  # noqa: E402

app = FastAPI(title="ApplyOS Backend", version="2.0.0")

# ── Rate limiting (slowapi) ───────────────────────────────────────────────────
try:
    from slowapi import Limiter, _rate_limit_exceeded_handler
    from slowapi.util import get_remote_address
    from slowapi.errors import RateLimitExceeded

    limiter = Limiter(key_func=get_remote_address)
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
    _RATE_LIMITING = True
except ImportError:
    logger.warn("slowapi.missing", detail="slowapi not installed — rate limiting disabled. Run: pip install slowapi")
    limiter = None
    _RATE_LIMITING = False

# ── CORS ──────────────────────────────────────────────────────────────────────
_ALLOWED_ORIGINS_ENV = os.getenv("ALLOWED_ORIGINS", "")
ALLOWED_ORIGINS = (
    [o.strip() for o in _ALLOWED_ORIGINS_ENV.split(",") if o.strip()]
    if _ALLOWED_ORIGINS_ENV
    else [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:4173",
        "http://localhost:3000",
    ]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Accept", "X-User-Id", "Authorization"],
)

# ── Session-isolated agent state ──────────────────────────────────────────────
# Each run gets its own UUID key so concurrent users don't corrupt each other.
_agent_sessions: dict[str, dict] = {}
_MAX_SESSIONS = 500


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def create_session(user_id: str = "anonymous") -> tuple[str, dict]:
    """Create a new isolated session. Returns (run_id, state_dict)."""
    run_id = str(_uuid.uuid4())
    state: dict = {
        "run_id":                  run_id,
        "user_id":                 user_id,
        "status":                  "idle",
        "message":                 "",
        "streaming_url":           "",
        "jobs_found":              0,
        "jobs_scored":             0,
        "applications_sent":       0,
        "applications_flagged":    0,
        "applications_skipped":    0,
        "activity_log":            [],   # list of {ts, icon, message, detail}
        "jobs":                    [],
        "error":                   None,
        "started_at":              _now_iso(),
        "completed_at":            "",
    }
    _agent_sessions[run_id] = state
    # Evict oldest sessions when limit is exceeded (LRU-ish)
    if len(_agent_sessions) > _MAX_SESSIONS:
        oldest = next(iter(_agent_sessions))
        _agent_sessions.pop(oldest, None)
    return run_id, state


def get_session(run_id: str) -> dict:
    return _agent_sessions.get(run_id, {
        "run_id":       run_id,
        "user_id":      "unknown",
        "status":       "not_found",
        "message":      "",
        "streaming_url": "",
        "jobs_found":   0,
        "jobs_scored":  0,
        "applications_sent":    0,
        "applications_flagged": 0,
        "applications_skipped": 0,
        "activity_log": [],
        "jobs":         [],
        "error":        "Session not found or expired",
        "started_at":   "",
        "completed_at": "",
    })


def add_activity(state: dict, icon: str, message: str, detail: str = ""):
    """Append an event to the run's activity log."""
    state["activity_log"].append({
        "ts":      _now_iso(),
        "icon":    icon,
        "message": message,
        "detail":  detail,
    })
    # Keep last 200 events to prevent unbounded growth
    if len(state["activity_log"]) > 200:
        state["activity_log"] = state["activity_log"][-200:]


async def _run_agent_background(
    run_id: str,
    platform: str,
    search_query: str,
    profile: dict,
    profile_text: str = "",
    mode: str = "search",
    credential: dict | None = None,
    controls: dict | None = None,
    user_id: str = "anonymous",
):
    """
    Background task: personalizes the query with LLM, then runs TinyFish browser agent.
    mode: "search" | "apply"
    """
    from routes.agent import run_agent_browse
    from llm import generate_search_query, extract_search_keywords

    state = _agent_sessions.get(run_id)
    if state is None:
        logger.error("session.missing", run_id=run_id)
        return

    def update_status(msg: str, streaming_url=None, jobs=None, error=None,
                      icon: str = "🔄", detail: str = ""):
        state["status"] = msg
        state["message"] = msg
        if streaming_url:
            state["streaming_url"] = streaming_url
        if jobs is not None:
            state["jobs"] = jobs
            state["jobs_found"] = len(jobs)
        if error:
            state["error"] = error
            state["status"] = "failed"
            state["completed_at"] = _now_iso()
        add_activity(state, icon, msg, detail)
        logger.info("agent.status", run_id=run_id, user_id=user_id, status=msg)

    final_query = search_query

    # Personalize query with LLM if profile provided
    if profile and any(profile.values()):
        update_status("Personalizing search query from your profile...", icon=">")
        try:
            optimized = generate_search_query(profile, search_query)
            if optimized and optimized != search_query:
                final_query = optimized
                update_status(f"Using optimized query: {final_query}", icon=">", detail=final_query)
        except Exception as e:
            logger.warn("llm.query_personalization.failed", run_id=run_id, error=str(e))
    elif profile_text:
        try:
            keywords = extract_search_keywords(profile_text)
            if keywords:
                final_query = search_query + " " + " ".join(keywords[:3])
                update_status(f"Enriched query: {final_query}", icon=">", detail=final_query)
        except Exception:
            pass

    if mode == "apply" and credential:
        update_status("Logging in and preparing to apply...", icon=">")
    else:
        update_status("Launching browser agent...", icon=">")

    await run_agent_browse(
        platform, final_query, profile, mode, credential,
        update_status, state, controls or {}, user_id,
    )


# ── Routers ───────────────────────────────────────────────────────────────────
from routes.agent import router as agent_router          # noqa: E402
from routes.scoring import router as scoring_router      # noqa: E402
from routes.resume import router as resume_router        # noqa: E402
from routes.schedule import router as schedule_router, init_scheduler  # noqa: E402
from routes.controls import router as controls_router    # noqa: E402
from routes.outcomes import router as outcomes_router    # noqa: E402
from routes.b2b import router as b2b_router              # noqa: E402
from routes.billing import router as billing_router      # noqa: E402

app.include_router(agent_router, prefix="/api")
app.include_router(scoring_router, prefix="/api")
app.include_router(resume_router, prefix="/api")
app.include_router(schedule_router, prefix="/api")
app.include_router(controls_router, prefix="/api")
app.include_router(outcomes_router, prefix="/api")
app.include_router(b2b_router, prefix="/api")
app.include_router(billing_router, prefix="/api")



@app.on_event("startup")
async def startup_event():
    logger.info("server.startup", detail="ApplyOS backend v2 starting")
    init_scheduler()

    # Sentry — optional error tracking (set SENTRY_DSN in .env to activate)
    _sentry_dsn = os.getenv("SENTRY_DSN", "")
    if _sentry_dsn:
        try:
            import sentry_sdk
            from sentry_sdk.integrations.fastapi import FastApiIntegration
            from sentry_sdk.integrations.starlette import StarletteIntegration
            sentry_sdk.init(
                dsn=_sentry_dsn,
                traces_sample_rate=0.2,
                integrations=[FastApiIntegration(), StarletteIntegration()],
            )
            logger.info("sentry.init", detail="Sentry error tracking enabled")
        except ImportError:
            logger.warn("sentry.missing", detail="sentry-sdk not installed — run: pip install sentry-sdk[fastapi]")


@app.get("/api/health")
async def health():
    import os
    from routes.schedule import _scheduler, _scheduled_job
    return {
        "status": "ok",
        "version": "2.0.0",
        "tinyfish_key_set": bool(os.getenv("TINYFISH_API_KEY")),
        "gemini_key_set":   bool(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")),
        "resend_key_set":   bool(os.getenv("RESEND_API_KEY")),
        "rate_limiting":    _RATE_LIMITING,
        "allowed_origins":  ALLOWED_ORIGINS,
        "scheduler_running": _scheduler is not None and _scheduler.running,
        "scheduled_job_active": _scheduled_job is not None,
    }
