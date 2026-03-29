from pydantic import BaseModel
from typing import List, Optional, Dict, Any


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


class AgentRunResponse(BaseModel):
    streamingUrl: str
    runId: str
    jobs: List[JobListing] = []
    status: str = "running"
