import os
import json
import logging
import asyncio
from concurrent.futures import ThreadPoolExecutor
import httpx
from fastapi import APIRouter, BackgroundTasks, HTTPException
from dotenv import load_dotenv
from models import JobListing, AgentRunResponse, AgentRunRequest
from services.gemini_scorer import score_job

load_dotenv()
logger = logging.getLogger(__name__)

router = APIRouter()

TINYFISH_API_KEY = os.getenv("TINYFISH_API_KEY", "")
TINYFISH_URL = "https://agent.tinyfish.ai/v1/automation/run-sse"

PLATFORM_URLS = {
    "wellfound": "https://wellfound.com/jobs",
    "linkedin": "https://www.linkedin.com/jobs",
    "ycombinator": "https://www.ycombinator.com/jobs",
    "unstop": "https://unstop.com/jobs",
    # google and internshala use hardcoded base URLs in run_agent_browse — not looked up here
    "internshala": "https://internshala.com/internships/",
}


LOGIN_URLS = {
    "wellfound": "https://wellfound.com/login",
    "linkedin": "https://www.linkedin.com/login",
    "ycombinator": "https://account.ycombinator.com/login",
    "unstop": "https://unstop.com/login",
}

APPLY_INSTRUCTIONS = {
    "wellfound": "Click the 'Apply' or 'Apply Now' button on the job page. Fill any form fields. Submit.",
    "linkedin": "Click 'Easy Apply' if available. Fill in required fields using the candidate profile. Submit the application.",
    "unstop": "Click 'Apply' or 'Register' on the opportunity page. Fill the form. Submit.",
    "ycombinator": "Click the apply/contact link. Note the application URL and submit if a form is available.",
}


def _build_login_steps(platform: str, email: str, password: str) -> str:
    login_url = LOGIN_URLS.get(platform, "")
    p = platform.lower()
    if p == "wellfound":
        return f"""    LOGIN STEP 1: Navigate to {login_url}
    LOGIN STEP 2: Enter email '{email}' in the email field.
    LOGIN STEP 3: Enter the password in the password field.
    LOGIN STEP 4: Click the 'Sign In' or 'Log In' button.
    LOGIN STEP 5: Wait for the page to load. You should see your Wellfound dashboard or feed.
    LOGIN STEP 6: Now navigate to {PLATFORM_URLS['wellfound']}"""

    elif p == "unstop":
        return f"""    LOGIN STEP 1: Navigate to {login_url}
    LOGIN STEP 2: Enter email '{email}' in the email/username field.
    LOGIN STEP 3: Enter the password in the password field.
    LOGIN STEP 4: Click 'Login' or 'Sign In'.
    LOGIN STEP 5: If a captcha appears, solve it.
    LOGIN STEP 6: Wait until you see your Unstop dashboard/feed (profile icon visible).
    LOGIN STEP 7: Now navigate to {PLATFORM_URLS['unstop']}"""

    elif p == "linkedin":
        return f"""    LOGIN STEP 1: Navigate to {login_url}
    LOGIN STEP 2: Enter email '{email}' in the email field.
    LOGIN STEP 3: Enter the password in the password field.
    LOGIN STEP 4: Click 'Sign in'.
    LOGIN STEP 5: If a verification step appears, wait — do not proceed further.
    LOGIN STEP 6: Wait for LinkedIn feed to load, then navigate to {PLATFORM_URLS['linkedin']}"""

    elif p == "ycombinator":
        return f"""    LOGIN STEP 1: Navigate to {login_url}
    LOGIN STEP 2: Enter email '{email}' and password, then sign in.
    LOGIN STEP 3: Navigate to {PLATFORM_URLS['ycombinator']}"""

    return ""


def _build_agent_goal(platform: str, search_query: str, profile: dict,
                      mode: str = "search", credential: dict | None = None) -> str:
    """
    Build a platform-specific, profile-aware agent goal for TinyFish.
    mode: "search" = browse + score | "apply" = login + browse + apply
    """
    target_url = PLATFORM_URLS.get(platform.lower(), PLATFORM_URLS["ycombinator"])

    # Profile context hint for the agent
    profile_hint = ""
    if profile:
        roles = profile.get("targetRoles") or []
        skills = (profile.get("skills") or [])[:5]
        locations = profile.get("locations") or []
        job_types = profile.get("jobTypes") or []
        exp = profile.get("experienceLevel") or ""

        hints = []
        if roles:
            hints.append(f"target roles: {', '.join(roles)}")
        if skills:
            hints.append(f"key skills: {', '.join(skills)}")
        if locations:
            hints.append(f"preferred locations: {', '.join(locations)} (or Remote)")
        if exp:
            hints.append(f"experience level: {exp}")
        if job_types:
            hints.append(f"job types: {', '.join(job_types)}")

        if hints:
            profile_hint = f"\n    Candidate preferences: {'; '.join(hints)}."

    # Blacklisted companies filter
    blacklisted = profile.get("blacklisted") or [] if profile else []
    blacklist_hint = ""
    if blacklisted:
        blacklist_hint = f"\n    SKIP any listings from these companies: {', '.join(blacklisted)}."

    # Platform-specific instructions
    if platform == "unstop":
        search_steps = f"""    Step 1: Navigate to {target_url}
    Step 2: IMPORTANT — If a login popup, sign-in modal, or overlay appears at any point, immediately close it by:
            - Clicking the X / Close button on the modal
            - Or pressing Escape key
            - Or clicking outside the modal to dismiss it
            Do NOT log in. Do NOT stop. Continue browsing as a guest.
    Step 3: If the page redirects to a login page, navigate back to {target_url} directly.
    Step 4: Find the search bar at the top of the page and type: '{search_query}'
    Step 5: Press Enter or click the search button.
    Step 6: If a login prompt appears again after searching, dismiss it the same way and continue.
    Step 7: Apply filters if available — select 'Jobs' or 'Opportunities' category to narrow results.
            Also apply the Location filter and select 'India' to show India-based listings only.
    Step 8: IMPORTANT — Only include listings located in India or marked as Remote/Work From Home. Skip any international listings."""
        post_search = """    Step 9: For each job listing visible in results, click its title to open full details.
    Step 10: If a login wall blocks the full job page, go back and extract data from what was visible in the listing card (title, company, location, tags) — do not stop.
    Step 11: Scroll slowly through each job description so the user can see it on the live feed."""

    elif platform == "linkedin":
        search_steps = f"""    Step 1: Navigate to {target_url}
    Step 2: In the 'Search jobs' field, type: '{search_query}'
    Step 3: Press Enter to search.
    Step 4: Use filters: select 'Internship' or 'Full-time' based on preference. In the Location filter, type 'India' and select it to restrict results to India only.
    Step 5: IMPORTANT — Only include listings located in India or marked as Remote/Work From Home. Skip any listings outside India."""
        post_search = """    Step 6: Click on each job card to open the full job description in the side panel.
    Step 7: Scroll through the description carefully.
    Step 8: Extract the Easy Apply URL or the job page URL."""

    elif platform == "wellfound":
        search_steps = f"""    Step 1: Navigate to {target_url}
    CRITICAL — Bot/Access Detection on Wellfound: If at any point you see a Cloudflare challenge,
            CAPTCHA, "Access Denied", "Security Verification", "Verify you are human", or any
            bot-detection page:
            - Do NOT attempt to solve or bypass it
            - Immediately extract any job titles/companies/snippets visible BEFORE the block
            - Use description: "Access restricted by Wellfound — try authenticated (apply) mode"
            - Return those partial listings and stop
    Step 2: If page loads normally, use the search/filter bar to search for: '{search_query}'
    Step 3: Press Enter or click search.
    Step 4: In the Location filter, type 'India' and select it. Also filter by 'Remote' to include remote roles.
            IMPORTANT — Only include listings in India or marked Remote/Work From Home. Skip listings outside India.
    Step 5: If a "Sign in to view" wall appears mid-browse, extract what's visible in the listing
            cards (title, company, location) without clicking further."""
        post_search = """    Step 7: Click into each startup job listing for full details.
    Step 8: Scroll through description, equity info, and tech stack.
    Step 9: Note the company stage (Seed/Series A etc.) from the listing."""

    elif platform == "ycombinator":
        search_steps = f"""    Step 1: Navigate to {target_url}
    Step 2: Use the search/filter at the top and search for: '{search_query}'
    Step 3: Browse the results — YC jobs may not have a traditional search bar, scroll and look for relevant roles.
    Step 4: IMPORTANT — Only collect listings where the location is India, Remote, or Work From Home.
            Skip listings that are US-only, Europe-only, or outside India."""
        post_search = """    Step 6: Click on each job listing to open the full description.
    Step 7: Scroll through the role requirements slowly.
    Step 8: Note the YC batch year and company name."""

    elif platform == "google":
        search_phrase = f"{search_query} internship jobs India site:internshala.com OR site:naukri.com OR site:linkedin.com"

        complete_goal = f"""
    You are a job search agent. Find REAL internship/job listings for: '{search_query}'.
    {profile_hint}{blacklist_hint}

    You are starting on the Google homepage (https://www.google.com).

    STEP 1: Click on the Google search box (the main text input in the center of the page).
    STEP 2: Type exactly this search query: {search_phrase}
    STEP 3: Press Enter to search.
    STEP 4: Wait for the search results page to load. You will see blue links to job listings on
            Internshala, Naukri, LinkedIn etc. — these do NOT require login to view.
    STEP 5: Click the FIRST relevant job/internship result link.
            On the job page: read the full title, company, location, stipend/salary, description, required skills.
            Note the exact page URL. Then press the browser Back button.
    STEP 6: Click the SECOND relevant result. Repeat Step 5.
    STEP 7: Click the THIRD relevant result. Repeat Step 5.
    STEP 8: Click the FOURTH relevant result. Repeat Step 5.
    STEP 9: Click the FIFTH relevant result. Repeat Step 5.
            If fewer than 5 results are relevant, stop after the last one.
    STEP 10: If a login wall appears on any job page, press Back immediately — NEVER log in.
             Extract whatever was visible before the wall and continue to the next result.

    FINAL STEP: Return all extracted listings as a JSON array with EXACTLY these fields:
    [
      {{
        "title": "exact job/internship title",
        "company": "company name",
        "location": "city in India or 'Work From Home' or 'Remote'",
        "salary": "stipend or salary e.g. '15000/month' or empty string",
        "url": "FULL direct URL of the listing page you visited (NOT the Google search URL)",
        "description": "2-3 sentence summary of the role and what is required",
        "tags": ["skill1", "skill2", "skill3"],
        "applied": false
      }}
    ]
    Return ONLY the raw JSON array starting with [ and ending with ]. No markdown, no extra text.
    """
        return complete_goal

    elif platform == "internshala":
        complete_goal = f"""
    You are a job search agent. Find internships and jobs for Indian students on Internshala.
    Target role: '{search_query}'
    {profile_hint}{blacklist_hint}

    IMPORTANT: Internshala does NOT require login to VIEW listings. Never log in.
    You are starting on https://internshala.com/internships/ — the base internships listing page.

    STEP 1: Look for the search bar at the top of the page (usually says "Search internships").
            Click it and type: {search_query}
            Press Enter or click the Search button.
    STEP 2: If there is no search bar visible, look for a filter/keyword input on the left sidebar
            and type: {search_query} there. Apply the filter.
    STEP 3: You will now see internship cards. Each card shows the title, company, location, stipend.
    STEP 4: Click the FIRST internship card to open its full details.
            Read: title, company, location (city or Work From Home), stipend, duration, description, required skills.
            Note the exact page URL of this listing.
            Press Back to return to the list.
    STEP 5: Click the SECOND card. Repeat Step 4.
    STEP 6: Click the THIRD card. Repeat Step 4.
    STEP 7: Click the FOURTH card. Repeat Step 4.
    STEP 8: Click the FIFTH card. Repeat Step 4.
            Stop early if fewer than 5 relevant results exist.
    STEP 9: If a "Login to apply" popup appears at any point, close it or press Escape — do NOT log in.
            Extract whatever details were visible before the popup and continue.

    FINAL STEP: Return ALL extracted listings as a valid JSON array.
    Use EXACTLY these field names:
    [
      {{
        "title": "exact internship/job title",
        "company": "company name",
        "location": "city name or 'Work From Home' or 'Hybrid'",
        "salary": "stipend e.g. '10000/month' or empty string",
        "url": "full URL of the Internshala listing page you visited",
        "description": "2-3 sentence summary of the role, responsibilities, and requirements",
        "tags": ["skill1", "skill2", "skill3"],
        "applied": false
      }}
    ]
    Return ONLY the raw JSON array starting with [ and ending with ]. No markdown, no extra text.
    """
        return complete_goal

    else:
        search_steps = f"""    Step 1: Navigate to {target_url}
    Step 2: Find the job search input and type: '{search_query}'
    Step 3: Press Enter to search.
    Step 4: Apply a location filter for 'India' if available.
    Step 5: IMPORTANT — Only include listings in India or marked as Remote/Work From Home. Skip any listings outside India."""
        post_search = """    Step 6: Click into relevant job listings for full details.
    Step 7: Scroll through each description."""

    select_step = "Step 8" if platform == "unstop" else ("Step 6" if platform == "wellfound" else "Step 5")

    # Login preamble (apply mode only)
    login_preamble = ""
    if mode == "apply" and credential:
        login_preamble = _build_login_steps(platform, credential["email"], credential["password"]) + "\n"

    # Apply instruction (apply mode only)
    apply_block = ""
    if mode == "apply":
        apply_instruction = APPLY_INSTRUCTIONS.get(platform, "Click Apply and submit the application.")
        name = profile.get("fullName", "") if profile else ""
        email = credential["email"] if credential else ""
        phone = profile.get("phone", "") if profile else ""
        apply_block = f"""
    APPLY STEP: For each job where the role title and description closely match the candidate's profile,
            attempt to apply immediately while still on that page.
            Candidate details for form filling:
              - Name: {name}
              - Email: {email}
              - Phone: {phone}
            {apply_instruction}
            After submitting (or if application is not possible), continue to the next listing.
            Track which jobs you applied to."""

    goal = f"""
    {login_preamble}{search_steps}{profile_hint}{blacklist_hint}
    {select_step}: From the results, identify the 3-5 most relevant job listings that match the candidate's profile.{post_search}{apply_block}
    FINAL STEP: After reviewing, extract ALL of the following for each job you visited:
            - title: the exact job role title
            - company: the company name
            - location: city in India, 'Remote', 'Work From Home', or 'Hybrid' (India-based only)
            - salary: salary, stipend, or compensation range if mentioned (else empty string)
            - url: the full direct URL of the job posting
            - description: a clear 2-3 sentence summary based on what you read
            - tags: list of required skills/technologies mentioned
            - applied: true if you submitted an application, false otherwise

    Step 10: Return ALL extracted jobs as a valid JSON array.
             Use EXACTLY these field names: title, company, location, salary, url, description, tags
             Return ONLY the raw JSON array starting with [ and ending with ]
             Do NOT include any other text, explanation, or markdown.
    """
    return goal


async def _score_jobs_parallel(cleaned_jobs: list, profile: dict) -> list:
    """
    Score all jobs concurrently using a thread pool.
    score_job() is synchronous (blocking Gemini call), so we run it in threads.
    """
    loop = asyncio.get_event_loop()
    max_workers = min(len(cleaned_jobs), 5)  # cap at 5 concurrent Gemini calls

    def _score_one(job: dict) -> dict:
        result = score_job(job, profile)
        job["score"] = result.get("score", 0)
        job["reason"] = result.get("reason", "")
        job["verdict"] = result.get("verdict", "skip")
        job["missing_skills"] = result.get("missing_skills", [])
        job["matching_skills"] = result.get("matching_skills", [])
        job["urgency_signals"] = result.get("urgency_signals", [])
        return job

    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        futures = [loop.run_in_executor(executor, _score_one, job) for job in cleaned_jobs]
        results = await asyncio.gather(*futures, return_exceptions=True)

    scored = []
    for i, result in enumerate(results):
        if isinstance(result, Exception):
            logger.warning(f"Scoring failed for job {i}: {result}")
            job = cleaned_jobs[i]
            job.update({"score": 0, "reason": "Scoring failed", "verdict": "skip",
                        "missing_skills": [], "matching_skills": [], "urgency_signals": []})
            scored.append(job)
        else:
            scored.append(result)
    return scored


async def run_agent_browse(platform: str, search_query: str, profile: dict,
                           mode: str = "search", credential: dict | None = None,
                           status_callback=None):
    """
    Core function: runs TinyFish browser agent, streams events, extracts + scores jobs.
    mode: "search" | "apply"
    """
    import urllib.parse as _urlparse
    if platform.lower() == "google":
        # Start at Google homepage — simple URL TinyFish can always open
        # The goal handles typing and navigating the search
        target_url = "https://www.google.com"
    elif platform.lower() == "internshala":
        # Use the base URL — always loads. Goal handles search navigation.
        target_url = "https://internshala.com/internships/"
    else:
        target_url = PLATFORM_URLS.get(platform.lower(), PLATFORM_URLS["ycombinator"])
    goal = _build_agent_goal(platform, search_query, profile, mode, credential)

    request_body = {
        "url": target_url,
        "goal": goal,
        "browser_profile": "lite"
    }

    timeout = httpx.Timeout(connect=60.0, read=420.0, write=60.0, pool=60.0)

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream(
                "POST",
                TINYFISH_URL,
                headers={
                    "X-API-Key": TINYFISH_API_KEY,
                    "Content-Type": "application/json",
                    "Accept": "text/event-stream",
                },
                json=request_body
            ) as response:
                if response.status_code != 200:
                    body = await response.aread()
                    raise Exception(f"TinyFish error {response.status_code}: {body.decode()}")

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
                                status_callback("Live stream connected", streaming_url=url)

                        elif event_type == "COMPLETE":
                            result = event.get("result", {})
                            logger.info("TinyFish COMPLETE event received")

                            # Extract raw jobs from various response shapes
                            raw_jobs = []
                            if isinstance(result, list):
                                raw_jobs = result
                            elif isinstance(result, dict):
                                for key in ["result", "jobs", "listings", "results", "data", "items", "postings"]:
                                    if key in result and isinstance(result[key], list):
                                        raw_jobs = result[key]
                                        break
                                if not raw_jobs:
                                    # Try parsing result as JSON string
                                    for key in ["result", "output", "text", "content"]:
                                        val = result.get(key, "")
                                        if isinstance(val, str) and val.strip().startswith("["):
                                            try:
                                                raw_jobs = json.loads(val)
                                                break
                                            except Exception:
                                                pass

                            # Normalize job fields
                            cleaned_jobs = []
                            for j in raw_jobs:
                                if not isinstance(j, dict):
                                    continue
                                tags = j.get("tags", [])
                                if isinstance(tags, str):
                                    tags = [t.strip() for t in tags.split(",") if t.strip()]
                                applied_val = j.get("applied", False)
                                if isinstance(applied_val, str):
                                    applied_val = applied_val.lower() in ("true", "yes", "1")
                                cleaned_jobs.append({
                                    "title": str(j.get("title") or j.get("role") or j.get("position") or "Unknown Role"),
                                    "company": str(j.get("company") or j.get("company_name") or "Unknown"),
                                    "location": str(j.get("location") or j.get("city") or "Remote"),
                                    "salary": str(j.get("salary") or j.get("compensation") or j.get("stipend") or j.get("pay") or ""),
                                    "url": str(j.get("url") or j.get("link") or j.get("href") or ""),
                                    "description": str(j.get("description") or j.get("summary") or j.get("about") or ""),
                                    "tags": tags,
                                    "applied": bool(applied_val),
                                })

                            if not cleaned_jobs:
                                logger.warning("No jobs extracted from TinyFish result")
                                if status_callback:
                                    status_callback("No jobs found — try a different query", jobs=[])
                                break

                            # Score all jobs in parallel (each is a Gemini API call)
                            if status_callback:
                                status_callback(f"Scoring {len(cleaned_jobs)} jobs with AI...")
                            scored_jobs = await _score_jobs_parallel(cleaned_jobs, profile)

                            # Sort by score descending
                            scored_jobs.sort(key=lambda x: x.get("score", 0), reverse=True)

                            if status_callback:
                                status_callback("Extraction complete", jobs=scored_jobs)
                            break

                        elif event_type in ["FAILED", "CANCELLED", "ERROR"]:
                            err_msg = str(event.get("error") or event.get("message") or "Unknown error")
                            logger.error(f"TinyFish {event_type}: {err_msg}")
                            if status_callback:
                                status_callback(f"Run {event_type.lower()}", error=err_msg)
                            break

                    except json.JSONDecodeError:
                        continue

    except Exception as e:
        logger.error(f"Agent browse error: {e}")
        if status_callback:
            status_callback("Error during agent run", error=str(e))


@router.post("/run-agent", response_model=AgentRunResponse)
async def run_agent(request: AgentRunRequest, background_tasks: BackgroundTasks):
    from main import create_session, _run_agent_background

    if not TINYFISH_API_KEY:
        raise HTTPException(status_code=500, detail="TINYFISH_API_KEY not set in .env file")

    # Create an isolated session for this run
    run_id, _ = create_session()

    profile_dict = request.profile.model_dump() if request.profile else {}
    credential_dict = request.credential.model_dump() if request.credential else None

    background_tasks.add_task(
        _run_agent_background,
        run_id,
        request.platform,
        request.search_query,
        profile_dict,
        request.profile_text,
        request.mode,
        credential_dict,
    )

    return AgentRunResponse(
        streamingUrl="",
        runId=run_id,
        jobs=[],
        status="started"
    )


@router.get("/health")
async def health():
    return {
        "status": "ok",
        "tinyfish_key_set": bool(TINYFISH_API_KEY),
        "supported_platforms": list(PLATFORM_URLS.keys()),
    }


@router.get("/run-status/{run_id}")
async def get_run_status(run_id: str):
    from main import get_session
    state = get_session(run_id)
    return {
        "runId": run_id,
        "status": state.get("status", ""),
        "streamingUrl": state.get("streaming_url", ""),
        "jobs": state.get("jobs", []),
        "error": state.get("error"),
    }
