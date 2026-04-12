from enum import Enum
from pydantic import BaseModel
from typing import List, Optional, Dict, Any


# ── Status enums ──────────────────────────────────────────────────────────────

class JobVerdict(str, Enum):
    APPLY     = "apply"
    FLAG      = "flag"
    SKIP      = "skip"
    DUPLICATE = "duplicate"


class RunStatus(str, Enum):
    IDLE        = "idle"
    QUEUED      = "queued"
    BROWSING    = "browsing"
    SCORING     = "scoring"
    APPLYING    = "applying"
    COMPLETED   = "completed"
    FAILED      = "failed"
    PAUSED      = "paused"
    DAILY_LIMIT = "daily_limit_reached"


# ── Domain models ─────────────────────────────────────────────────────────────

class ProjectItem(BaseModel):
    name: str = ""
    techStack: str = ""
    description: str = ""
    url: str = ""


class UserProfile(BaseModel):
    # Personal
    fullName: str = ""
    college: str = ""
    degree: str = ""
    graduationYear: str = ""
    cgpa: str = ""
    city: str = ""
    linkedin: str = ""
    github: str = ""
    portfolio: str = ""
    phone: str = ""
    email: str = ""
    # Skills
    skills: List[str] = []
    certifications: List[str] = []
    # Experience
    experienceLevel: str = ""
    experienceDesc: str = ""
    projects: List[ProjectItem] = []
    # Preferences
    targetRoles: List[str] = []
    jobTypes: List[str] = []
    locations: List[str] = []
    minStipend: int = 0
    platforms: List[str] = []
    fitThreshold: int = 70
    blacklisted: List[str] = []
    resumeSummary: str = ""
    # Extended preferences (new)
    preferredCompanies: List[str] = []
    blacklist_keywords: List[str] = []


class UserControls(BaseModel):
    """
    Fine-grained agent controls — adjustable without a full profile resave.
    The frontend stores these in localStorage and sends them with each run.
    """
    confidence_threshold: int = 70      # score >= this → auto-apply
    daily_limit: int = 10               # max applications per day
    blacklist_keywords: List[str] = []  # skip jobs with these words in title
    blacklist_companies: List[str] = [] # skip these companies
    paused: bool = False                # pause all agent activity
    auto_apply: bool = False            # if False, all qualifying jobs go to flagged queue
    require_cover_letter: bool = True   # generate cover letter before applying


class PlatformCredential(BaseModel):
    email: str
    password: str


class AgentRunRequest(BaseModel):
    platform: str = "ycombinator"
    search_query: str
    profile: Optional[UserProfile] = None
    profile_text: str = ""
    # "search" = browse and score only | "apply" = login + browse + apply
    mode: str = "search"
    credential: Optional[PlatformCredential] = None
    # User controls (optional — defaults applied if not sent)
    controls: Optional[UserControls] = None
    # Stable user ID from frontend (localStorage UUID)
    user_id: str = "anonymous"


class JobListing(BaseModel):
    title: str
    company: str
    location: str
    salary: str = ""
    url: str = ""
    description: str = ""
    tags: List[str] = []
    score: int = 0
    reason: str = ""
    verdict: str = "skip"
    missing_skills: List[str] = []
    matching_skills: List[str] = []
    urgency_signals: List[str] = []
    score_breakdown: Dict[str, Any] = {}
    applied: bool = False
    applied_at: str = ""
    platform: str = ""
    cover_letter_preview: str = ""
    error_reason: str = ""


class AgentRunResponse(BaseModel):
    streamingUrl: str
    runId: str
    jobs: List[JobListing] = []
    status: str = "running"


class ActivityEvent(BaseModel):
    ts: str
    icon: str          # emoji icon for the feed
    message: str
    detail: str = ""


class RunState(BaseModel):
    """Full run state — stored in memory, returned by /run-status/{run_id}"""
    run_id: str
    user_id: str
    status: str = RunStatus.IDLE
    message: str = ""
    streaming_url: str = ""
    jobs_found: int = 0
    jobs_scored: int = 0
    applications_sent: int = 0
    applications_flagged: int = 0
    applications_skipped: int = 0
    activity_log: List[ActivityEvent] = []
    jobs: List[Dict] = []
    error: Optional[str] = None
    started_at: str = ""
    completed_at: str = ""
