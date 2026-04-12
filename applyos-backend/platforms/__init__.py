"""
Platform registry — import PLATFORMS or get_platform() from here.
"""
from platforms.base import JobPlatform
from platforms.wellfound import WellfoundPlatform
from platforms.linkedin import (
    LinkedInPlatform,
    YCombinatorPlatform,
    UnstopPlatform,
    InternShalaPlatform,
    GoogleSearchPlatform,
)

PLATFORMS: dict[str, JobPlatform] = {
    "wellfound":   WellfoundPlatform(),
    "linkedin":    LinkedInPlatform(),
    "ycombinator": YCombinatorPlatform(),
    "unstop":      UnstopPlatform(),
    "internshala": InternShalaPlatform(),
    "google":      GoogleSearchPlatform(),
}


def get_platform(name: str) -> JobPlatform:
    """Return platform adapter by name, defaulting to YC if unknown."""
    return PLATFORMS.get((name or "").lower(), PLATFORMS["ycombinator"])
