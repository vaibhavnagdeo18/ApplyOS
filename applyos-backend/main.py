import logging
import uuid as _uuid
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from models import AgentRunRequest  # noqa: F401

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(title="ApplyOS Backend")

# ── Session-isolated agent state ────────────────────────────────────────────
# Each run gets its own UUID key so concurrent users don't corrupt each other.
_agent_sessions: dict[str, dict] = {}
_MAX_SESSIONS = 50  # cap memory; oldest sessions are evicted first


def create_session() -> tuple[str, dict]:
    """Create a new isolated session. Returns (run_id, state_dict)."""
    run_id = str(_uuid.uuid4())
    state: dict = {"status": "idle", "streaming_url": "", "jobs": [], "error": None}
    _agent_sessions[run_id] = state
    # Evict oldest session when limit is exceeded
    if len(_agent_sessions) > _MAX_SESSIONS:
        oldest = next(iter(_agent_sessions))
        _agent_sessions.pop(oldest, None)
    return run_id, state


def get_session(run_id: str) -> dict:
    return _agent_sessions.get(run_id, {
        "status": "not_found",
        "streaming_url": "",
        "jobs": [],
        "error": "Session not found or expired",
    })


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:4173",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Accept"],
)


async def _run_agent_background(
    run_id: str,
    platform: str,
    search_query: str,
    profile: dict,
    profile_text: str = "",
    mode: str = "search",
    credential: dict | None = None,
):
    """
    Background task: personalizes the query with LLM, then runs TinyFish browser agent.
    mode: "search" | "apply"
    """
    from routes.agent import run_agent_browse
    from llm import generate_search_query, extract_search_keywords

    state = _agent_sessions.get(run_id)
    if state is None:
        logger.error(f"Session {run_id} missing — background task aborted")
        return

    def update_status(msg, streaming_url=None, jobs=None, error=None):
        state["status"] = msg
        if streaming_url:
            state["streaming_url"] = streaming_url
        if jobs is not None:
            state["jobs"] = jobs
        if error:
            state["error"] = error
        logger.info(f"[{run_id[:8]}] {msg}")

    final_query = search_query

    if profile and any(profile.values()):
        update_status("Personalizing search query from your profile...")
        optimized = generate_search_query(profile, search_query)
        if optimized and optimized != search_query:
            final_query = optimized
            update_status(f"Using optimized query: {final_query}")
    elif profile_text:
        update_status("Extracting keywords from profile text...")
        keywords = extract_search_keywords(profile_text)
        if keywords:
            final_query = search_query + " " + " ".join(keywords[:3])
            update_status(f"Enriched query: {final_query}")

    if mode == "apply" and credential:
        update_status("Logging in and preparing to apply...")
    else:
        update_status("Launching browser agent...")

    await run_agent_browse(platform, final_query, profile, mode, credential, update_status)


from routes.agent import router as agent_router
from routes.scoring import router as scoring_router
from routes.resume import router as resume_router
from routes.schedule import router as schedule_router, init_scheduler

app.include_router(agent_router, prefix="/api")
app.include_router(scoring_router, prefix="/api")
app.include_router(resume_router, prefix="/api")
app.include_router(schedule_router, prefix="/api")


@app.on_event("startup")
async def startup_event():
    init_scheduler()
