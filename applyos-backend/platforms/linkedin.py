"""LinkedIn platform adapter (Easy Apply focus)."""
from platforms.base import JobPlatform


class LinkedInPlatform(JobPlatform):
    name = "linkedin"
    base_url = "https://www.linkedin.com/jobs"

    def browse_goal(self, roles: str, location: str, profile: dict) -> str:
        job_types = profile.get("jobTypes") or []
        blacklisted = profile.get("blacklisted") or []

        type_hint = f"\n    Prefer job types: {', '.join(job_types)}." if job_types else ""
        blacklist_hint = ""
        if blacklisted:
            blacklist_hint = f"\n    SKIP any listings from these companies: {', '.join(blacklisted)}."

        return f"""
    You are a job search agent browsing LinkedIn Jobs.
    {type_hint}{blacklist_hint}

    Step 1: Navigate to {self.base_url}
    Step 2: In the 'Search jobs' field, type: '{roles}'
    Step 3: Press Enter to search.
    Step 4: In the Location filter, type '{location}' and select it.
            Also filter for 'Easy Apply' jobs where possible to find directly applicable listings.
    Step 5: IMPORTANT — Only include listings in {location} or marked as Remote/Work From Home.
            Skip promoted posts. Skip listings outside the target location.
    Step 6: Click on each job card to open the full job description in the side panel.
    Step 7: Scroll through the description carefully.
    Step 8: Note whether each listing has 'Easy Apply' button (mark in tags).
    Step 9: Extract the job page URL for each listing.

    FINAL STEP: Return ALL extracted listings as a valid JSON array:
    [
      {{
        "title": "exact job role title",
        "company": "company name",
        "location": "city or 'Remote'",
        "salary": "salary range if shown or empty string",
        "url": "full direct URL of the job posting",
        "description": "2-3 sentence summary of role and requirements",
        "tags": ["skill1", "skill2", "Easy Apply"],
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
    STEP 0 (Login): Navigate to https://www.linkedin.com/login
    - Enter email '{email}' and password.
    - Click 'Sign in'. If a verification step appears, wait — do not proceed.
    - Wait for LinkedIn feed to load.
"""

        return f"""
    You are applying to a job on LinkedIn using Easy Apply.
{login_steps}
    Step 1: Navigate to {job_url}
    Step 2: Click 'Easy Apply' if available. If only 'Apply' is shown, click it and note the external URL.
    Step 3: Fill in required fields:
            - Name: {name}
            - Email: {email}
            - Phone: {phone}
    Step 4: If a cover letter / additional info field is present, paste:
            "{cl_preview}"
    Step 5: Click 'Next' through each step and finally 'Submit application'.
    Step 6: Report the outcome (applied / form not found / login required / external link).
"""


class YCombinatorPlatform(JobPlatform):
    name = "ycombinator"
    base_url = "https://www.ycombinator.com/jobs"

    def browse_goal(self, roles: str, location: str, profile: dict) -> str:
        blacklisted = profile.get("blacklisted") or []
        blacklist_hint = ""
        if blacklisted:
            blacklist_hint = f"\n    SKIP any listings from these companies: {', '.join(blacklisted)}."

        return f"""
    You are a job search agent browsing Y Combinator Jobs.
    {blacklist_hint}

    Step 1: Navigate to {self.base_url}
    Step 2: Use the search/filter at the top and search for: '{roles}'
    Step 3: Wait for the results to load. Scroll to see the job cards.
    Step 4: DO NOT click into individual listings. Read all data directly from the cards visible on the page.
    Step 5: Only collect listings where the location is {location}, Remote, or Work From Home. Collect exactly 5.

    FINAL STEP: Return the 5 listings as a valid JSON array:
    [
      {{
        "title": "exact job role title",
        "company": "company name (include YC batch if visible)",
        "location": "city or 'Remote'",
        "salary": "compensation if mentioned or empty string",
        "url": "full direct URL of the job posting",
        "description": "2-3 sentence summary",
        "tags": ["skill1", "skill2"],
        "applied": false
      }}
    ]
    Return ONLY the raw JSON array. No markdown, no extra text.
"""

    def apply_goal(self, job_url: str, profile: dict, cover_letter: str,
                   credential: dict | None = None) -> str:
        name = profile.get("fullName", "")
        email = credential["email"] if credential else profile.get("email", "")
        return f"""
    Navigate to {job_url}. Click the apply/contact link.
    Fill Name: {name}, Email: {email}.
    Submit if a form is available. Report the outcome.
"""


class UnstopPlatform(JobPlatform):
    name = "unstop"
    base_url = "https://unstop.com/jobs"

    def browse_goal(self, roles: str, location: str, profile: dict) -> str:
        blacklisted = profile.get("blacklisted") or []
        blacklist_hint = ""
        if blacklisted:
            blacklist_hint = f"\n    SKIP any listings from these companies: {', '.join(blacklisted)}."

        return f"""
    You are a job search agent browsing Unstop.
    {blacklist_hint}

    Step 1: Navigate to {self.base_url}
    IMPORTANT — If a login popup, sign-in modal, or overlay appears at any point, immediately close it.
    Do NOT log in. Continue browsing as a guest.
    Step 2: Find the search bar and type: '{roles}'. Press Enter.
    Step 3: Apply filters — select 'Jobs' category, Location filter: '{location}'.
    Step 4: DO NOT click into individual listings. Read all data directly from the listing cards.
    Step 5: Collect exactly 5 listings. Only include listings in {location} or marked as Remote/Work From Home.

    FINAL STEP: Return ALL extracted listings as a valid JSON array:
    [
      {{
        "title": "exact title",
        "company": "company name",
        "location": "city or 'Remote'",
        "salary": "stipend/salary or empty string",
        "url": "full URL of the listing",
        "description": "2-3 sentence summary",
        "tags": ["skill1", "skill2"],
        "applied": false
      }}
    ]
    Return ONLY the raw JSON array. No markdown, no extra text.
"""

    def apply_goal(self, job_url: str, profile: dict, cover_letter: str,
                   credential: dict | None = None) -> str:
        name = profile.get("fullName", "")
        email = credential["email"] if credential else ""
        return f"""
    Navigate to {job_url}. Click 'Apply' or 'Register'.
    Fill: Name: {name}, Email: {email}.
    Submit the form. Report outcome.
"""


class InternShalaPlatform(JobPlatform):
    name = "internshala"
    base_url = "https://internshala.com/internships/"

    def start_url(self) -> str:
        return self.base_url

    def browse_goal(self, roles: str, location: str, profile: dict) -> str:
        keyword_slug = roles.lower().replace(' ', '-')
        return f"""
    You are a job search agent on Internshala (India's internship platform).
    Internshala does NOT require login to VIEW listings. Never log in.

    GOAL: Find internships specifically for '{roles}'. Do NOT collect generic or unrelated listings.

    Step 1: Navigate to: https://internshala.com/internships/keywords-{keyword_slug}/
    Step 2: Wait for the page to load fully.
            IMPORTANT — If the page redirected to the Internshala homepage OR shows listings
            unrelated to '{roles}' (e.g. finance, sales, CA when you searched for ML):
            - Go to https://internshala.com/internships/
            - Find the search box at the top of the page
            - Type '{roles}' in the search box and press Enter
            - Wait for the filtered results to load
    Step 3: Verify that the listings shown are relevant to '{roles}'. If they are not, repeat Step 2.
    Step 4: DO NOT click into individual cards. Read ALL data directly from the listing cards visible.
            Each card shows: title, company, location, stipend, skills/tags.
    Step 5: Collect exactly 5 listings that are relevant to '{roles}'. If a popup appears, close it — never log in.

    FINAL STEP: Return the 5 listings as a valid JSON array:
    [
      {{
        "title": "exact internship/job title",
        "company": "company name",
        "location": "city or 'Work From Home' or 'Hybrid'",
        "salary": "stipend e.g. '10000/month' or empty string",
        "url": "full URL of the Internshala listing",
        "description": "1-2 sentence summary from the card",
        "tags": ["skill1", "skill2"],
        "applied": false
      }}
    ]
    Return ONLY the raw JSON array. No markdown, no extra text.
"""

    def apply_goal(self, job_url: str, profile: dict, cover_letter: str,
                   credential: dict | None = None) -> str:
        name = profile.get("fullName", "")
        email = credential["email"] if credential else ""
        return f"""
    Navigate to {job_url}. Click 'Apply Now'. Log in if required.
    Fill: Name: {name}, Email: {email}.
    Submit. Report outcome.
"""


class GoogleSearchPlatform(JobPlatform):
    name = "google"
    base_url = "https://www.google.com"

    def start_url(self) -> str:
        return "https://www.google.com"

    def browse_goal(self, roles: str, location: str, profile: dict) -> str:
        search_phrase = (
            f"{roles} internship jobs {location} "
            "site:internshala.com OR site:naukri.com OR site:linkedin.com"
        )
        return f"""
    You are a job search agent. Find REAL internship/job listings for: '{roles}'.

    You are starting on the Google homepage.

    STEP 1: Click on the Google search box. Type exactly: {search_phrase}
    STEP 2: Press Enter to search.
    STEP 3: You will see blue links to job listings. Do NOT log in to any site.
    STEP 4-8: Click each of the first 5 relevant job/internship result links.
              On each job page: read title, company, location, stipend/salary, description, skills.
              Note the exact page URL. Press Back.
    STEP 9: If a login wall appears, press Back — NEVER log in.

    FINAL STEP: Return ALL extracted listings as a valid JSON array:
    [
      {{
        "title": "exact job/internship title",
        "company": "company name",
        "location": "city in {location} or 'Work From Home' or 'Remote'",
        "salary": "stipend or salary e.g. '15000/month' or empty string",
        "url": "FULL direct URL of the listing page (NOT the Google search URL)",
        "description": "2-3 sentence summary",
        "tags": ["skill1", "skill2"],
        "applied": false
      }}
    ]
    Return ONLY the raw JSON array. No markdown, no extra text.
"""

    def apply_goal(self, job_url: str, profile: dict, cover_letter: str,
                   credential: dict | None = None) -> str:
        return f"Navigate to {job_url} and apply. Report outcome."


