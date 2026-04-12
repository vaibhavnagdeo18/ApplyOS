"""
Abstract base class for job platforms.
Each platform adapter provides platform-specific TinyFish goal strings
and URL mappings. The agent_worker uses this interface uniformly.
"""
from abc import ABC, abstractmethod


class JobPlatform(ABC):
    name: str = ""
    base_url: str = ""

    @abstractmethod
    def browse_goal(self, roles: str, location: str, profile: dict) -> str:
        """Return the TinyFish goal string for browsing/searching this platform."""

    @abstractmethod
    def apply_goal(self, job_url: str, profile: dict, cover_letter: str,
                   credential: dict | None = None) -> str:
        """Return the TinyFish goal string for applying to a job on this platform."""

    def start_url(self) -> str:
        """Return the URL TinyFish should navigate to first."""
        return self.base_url

    def parse_jobs(self, raw_result) -> list[dict]:
        """
        Parse raw TinyFish result into a list of job dicts.
        Default implementation handles JSON array or dict-with-list patterns.
        Override if the platform needs custom parsing.
        """
        import json as _json

        if isinstance(raw_result, list):
            return raw_result
        if isinstance(raw_result, dict):
            for key in ["result", "jobs", "listings", "results", "data", "items", "postings"]:
                if key in raw_result and isinstance(raw_result[key], list):
                    return raw_result[key]
            for key in ["result", "output", "text", "content"]:
                val = raw_result.get(key, "")
                if isinstance(val, str) and val.strip().startswith("["):
                    try:
                        return _json.loads(val)
                    except Exception:
                        pass
        return []
