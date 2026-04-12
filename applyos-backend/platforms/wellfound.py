"""Wellfound (AngelList) platform adapter."""
from platforms.base import JobPlatform


class WellfoundPlatform(JobPlatform):
    name = "wellfound"
    base_url = "https://wellfound.com/jobs"

    def browse_goal(self, roles: str, location: str, profile: dict) -> str:
        skills = (profile.get("skills") or [])[:5]
        exp = profile.get("experienceLevel") or ""
        blacklisted = profile.get("blacklisted") or []

        blacklist_hint = ""
        if blacklisted:
            blacklist_hint = f"\n    SKIP any listings from these companies: {', '.join(blacklisted)}."

        skill_hint = f"\n    Candidate key skills: {', '.join(skills)}." if skills else ""
        exp_hint = f" Experience level: {exp}." if exp else ""

        return f"""
    You are a job search agent browsing Wellfound (startup jobs).
    {skill_hint}{exp_hint}{blacklist_hint}

    CRITICAL — Bot/Access Detection on Wellfound: If at any point you see a Cloudflare challenge,
            CAPTCHA, "Access Denied", "Security Verification", "Verify you are human", or any
            bot-detection page:
            - Do NOT attempt to solve or bypass it
            - Immediately extract any job titles/companies/snippets visible BEFORE the block
            - Return those partial listings and stop

    Step 1: Navigate to {self.base_url}
    Step 2: If page loads normally, use the search/filter bar to search for: '{roles}'
    Step 3: Press Enter or click search.
    Step 4: In the Location filter, type '{location}' and also enable 'Remote' to include remote roles.
            IMPORTANT — Only include listings in {location} or marked Remote/Work From Home.
    Step 5: If a "Sign in to view" wall appears mid-browse, extract what's visible in the listing cards only.
    Step 6: Click into each startup job listing for full details. Note company stage (Seed/Series A etc.)
    Step 7: Scroll through description, equity info, and tech stack.

    FINAL STEP: Return ALL extracted listings as a valid JSON array with EXACTLY these fields:
    [
      {{
        "title": "exact job role title",
        "company": "company name",
        "location": "city or 'Remote' or 'Work From Home'",
        "salary": "compensation range or empty string",
        "url": "full direct URL of the job posting",
        "description": "2-3 sentence summary of the role and requirements",
        "tags": ["skill1", "skill2", "skill3"],
        "applied": false
      }}
    ]
    Return ONLY the raw JSON array starting with [ and ending with ]. No markdown, no extra text.
"""

    def apply_goal(self, job_url: str, profile: dict, cover_letter: str,
                   credential: dict | None = None) -> str:
        name = profile.get("fullName", "")
        email = credential["email"] if credential else profile.get("email", "")
        phone = profile.get("phone", "")
        cl_preview = cover_letter[:300] if cover_letter else ""

        login_steps = ""
        if credential:
            login_steps = f"""
    STEP 0 (Login): Navigate to https://wellfound.com/login
    - Enter email '{email}' and password.
    - Click 'Sign In'. Wait for the dashboard to load.
"""

        return f"""
    You are applying to a job on Wellfound.
{login_steps}
    Step 1: Navigate to {job_url}
    Step 2: Click the 'Apply' or 'Apply Now' button.
    Step 3: Fill any form fields:
            - Name: {name}
            - Email: {email}
            - Phone: {phone}
    Step 4: If a cover letter field is present, paste:
            "{cl_preview}"
    Step 5: Submit the application.
    Step 6: Report the outcome (applied / form not found / login required).
"""
