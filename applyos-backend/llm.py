import os
import json
import logging
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)

GOOGLE_API_KEY   = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
FIREWORKS_API_KEY = os.getenv("FIREWORKS_API_KEY", "")

if GOOGLE_API_KEY:
    genai.configure(api_key=GOOGLE_API_KEY)

# ── Gemini client (cover letters, resume parsing, query personalization) ──────
_model: genai.GenerativeModel | None = None

def _get_model() -> genai.GenerativeModel:
    global _model
    if _model is None:
        _model = genai.GenerativeModel("gemini-1.5-flash")
    return _model

# ── Fireworks AI client (high-volume job scoring) ─────────────────────────────
_FIREWORKS_BASE         = "https://api.fireworks.ai/inference/v1"
_FIREWORKS_SCORE_MODEL  = "accounts/fireworks/models/llama-v3p1-8b-instruct"   # fast + cheap
_FIREWORKS_REASON_MODEL = "accounts/fireworks/models/llama-v3p3-70b-instruct"  # complex reasoning

_fw_client = None

def _get_fireworks_client():
    global _fw_client
    if _fw_client is None:
        try:
            from openai import OpenAI
        except ImportError:
            raise ImportError("openai package not installed — run: pip install openai>=1.0.0")
        _fw_client = OpenAI(base_url=_FIREWORKS_BASE, api_key=FIREWORKS_API_KEY)
    return _fw_client


def score_job_fireworks(job: dict, profile: dict) -> dict:
    """
    Score a job listing using Fireworks AI (llama-v3p1-8b-instruct).

    Fast + cheap alternative to Gemini for high-volume scoring.
    Returns the same format as services/gemini_scorer.score_job():
      {score, reason, verdict, matching_skills, missing_skills, urgency_signals}

    Falls back to Gemini if FIREWORKS_API_KEY is not set or the call fails.
    """
    if not FIREWORKS_API_KEY:
        logger.debug("[fireworks] FIREWORKS_API_KEY not set — falling back to Gemini")
        from services.gemini_scorer import score_job as _gemini_score
        return _gemini_score(job, profile)

    skills       = profile.get("skills") or []
    target_roles = profile.get("targetRoles") or []
    experience   = profile.get("experienceLevel") or "fresher"
    exp_desc     = (profile.get("experienceDesc") or "")[:150]
    tags         = job.get("tags") or []
    description  = (job.get("description") or "")[:500]
    fit_threshold = int(profile.get("fitThreshold") or 70)
    apply_t = fit_threshold
    flag_t  = max(40, fit_threshold - 20)

    prompt = f"""You are a job-fit scorer. Evaluate how well this candidate matches the job.

Candidate:
- Skills: {', '.join(skills) or 'not listed'}
- Target roles: {', '.join(target_roles) or 'any'}
- Experience: {experience}{(' — ' + exp_desc) if exp_desc else ''}
- Location preference: {', '.join(profile.get('locations') or []) or 'any'}
- Min stipend: {profile.get('minStipend') or 'not specified'}

Job:
- Title: {job.get('title') or 'N/A'}
- Company: {job.get('company') or 'N/A'}
- Location: {job.get('location') or 'N/A'}
- Salary: {job.get('salary') or 'not mentioned'}
- Required skills: {', '.join(tags) or 'see description'}
- Description: {description}

Score 0-100. Thresholds: apply≥{apply_t}, flag≥{flag_t}, skip<{flag_t}.

Return ONLY valid JSON, nothing else:
{{"score": <integer>, "reason": "<one sentence explaining the score>", "verdict": "<apply|flag|skip>", "matching_skills": ["<skills in both candidate and job>"], "missing_skills": ["<skills required by job but absent from candidate>"]}}"""

    try:
        client = _get_fireworks_client()
        resp = client.chat.completions.create(
            model=_FIREWORKS_SCORE_MODEL,
            messages=[{"role": "user", "content": prompt}],
            response_format={"type": "json_object"},
            temperature=0.1,
            max_tokens=350,
        )
        text = resp.choices[0].message.content or ""
        result = json.loads(text.strip())

        score = max(0, min(100, int(result.get("score", 0))))
        verdict = str(result.get("verdict", "skip")).lower()
        if verdict not in ("apply", "flag", "skip"):
            verdict = "apply" if score >= apply_t else ("flag" if score >= flag_t else "skip")

        # Track cost
        usage = resp.usage
        if usage:
            try:
                from utils.cost_tracker import record_fireworks_score_call
                record_fireworks_score_call(
                    run_id="",   # no run_id context here; tracked at call site when possible
                    input_tokens=usage.prompt_tokens,
                    output_tokens=usage.completion_tokens,
                )
            except Exception:
                pass

        logger.info(f"[fireworks] Scored '{job.get('title')}' → {score} ({verdict})")
        return {
            "score":           score,
            "reason":          str(result.get("reason", "")),
            "verdict":         verdict,
            "matching_skills": result.get("matching_skills", []),
            "missing_skills":  result.get("missing_skills", []),
            "urgency_signals": [],
        }

    except Exception as e:
        logger.warning(f"[fireworks] Scoring failed: {e} — falling back to Gemini")
        try:
            from services.gemini_scorer import score_job as _gemini_score
            return _gemini_score(job, profile)
        except Exception as e2:
            logger.error(f"[fireworks] Gemini fallback also failed: {e2}")
            return {
                "score": 0, "reason": "Scoring unavailable",
                "verdict": "skip", "matching_skills": [], "missing_skills": [], "urgency_signals": [],
            }


def build_profile_summary(profile: dict) -> str:
    """Convert structured profile dict into a rich text summary for LLM prompts."""
    parts = []
    if profile.get("fullName"):
        parts.append(f"Name: {profile['fullName']}")
    if profile.get("college"):
        parts.append(f"College: {profile['college']}, {profile.get('degree', '')} ({profile.get('graduationYear', '')}), CGPA: {profile.get('cgpa', '')}")
    if profile.get("skills"):
        parts.append(f"Skills: {', '.join(profile['skills'])}")
    if profile.get("certifications"):
        parts.append(f"Certifications: {', '.join(profile['certifications'])}")
    if profile.get("experienceLevel"):
        parts.append(f"Experience Level: {profile['experienceLevel']}")
    if profile.get("experienceDesc"):
        parts.append(f"Experience: {profile['experienceDesc']}")
    if profile.get("projects"):
        proj_lines = []
        for p in profile["projects"]:
            if isinstance(p, dict) and p.get("name"):
                proj_lines.append(f"{p['name']} ({p.get('techStack', '')}): {p.get('description', '')}")
        if proj_lines:
            parts.append("Projects:\n" + "\n".join(proj_lines))
    if profile.get("targetRoles"):
        parts.append(f"Target Roles: {', '.join(profile['targetRoles'])}")
    if profile.get("jobTypes"):
        parts.append(f"Job Types: {', '.join(profile['jobTypes'])}")
    if profile.get("locations"):
        parts.append(f"Preferred Locations: {', '.join(profile['locations'])}")
    if profile.get("minStipend"):
        parts.append(f"Min Stipend: ₹{profile['minStipend']}")
    if profile.get("resumeSummary"):
        parts.append(f"Resume Summary: {profile['resumeSummary']}")
    return "\n".join(parts)


def generate_search_query(profile: dict, base_query: str) -> str:
    """
    Given a structured user profile and a base search query, use Gemini to produce
    a personalized, keyword-rich search query optimized for job boards.
    Returns the enriched query string.
    """
    if not GOOGLE_API_KEY:
        return base_query

    profile_summary = build_profile_summary(profile)
    if not profile_summary.strip():
        return base_query

    try:
        model = _get_model()
        prompt = f"""You are a job search optimizer. Given a candidate's profile and their base search query,
generate the BEST possible search query string for a job board search input.

Rules:
- Output ONLY the search query string (max 80 chars), nothing else
- Combine the most relevant skills, role title, and experience level
- Keep it natural — like what a recruiter would type
- Do NOT use boolean operators like AND/OR (job boards don't support them)
- Prioritize the candidate's top skills and target role

Candidate Profile:
{profile_summary}

Base Query (what they typed): {base_query}

Output the optimized search query:"""

        response = model.generate_content(prompt)
        result = response.text.strip().strip('"').strip("'")
        if result:
            logger.info(f"Optimized query: '{base_query}' -> '{result}'")
            return result
        return base_query

    except Exception as e:
        logger.error(f"Query optimization error: {e}")
        return base_query


def parse_resume_to_profile(resume_text: str) -> dict:
    """
    Parse resume plain-text and extract structured UserProfile fields using Gemini.
    Returns a dict with keys matching the UserProfile model.
    """
    if not GOOGLE_API_KEY:
        raise ValueError("GEMINI_API_KEY (or GOOGLE_API_KEY) is not set on the server.")

    prompt = f"""You are a precise resume parser. Extract structured information from the resume text below.
Return ONLY a valid JSON object with EXACTLY these keys (use empty string or empty array if not found):

{{
  "fullName": "string",
  "college": "string",
  "degree": "string (e.g. B.Tech Computer Science)",
  "graduationYear": "string (4-digit year, e.g. 2026)",
  "cgpa": "string (e.g. 8.5 or 3.8/4.0)",
  "city": "string",
  "linkedin": "string (full URL or empty)",
  "github": "string (full URL or empty)",
  "portfolio": "string (full URL or empty)",
  "skills": ["array of technical skills, tools, languages"],
  "certifications": ["array of certifications"],
  "experienceLevel": "string — one of: fresher, intern, junior, mid, senior",
  "experienceDesc": "string (1-2 sentence summary of work experience)",
  "projects": [
    {{
      "name": "string",
      "techStack": "string (comma-separated technologies)",
      "description": "string (1-2 sentences)",
      "url": "string (GitHub/live URL or empty)"
    }}
  ],
  "targetRoles": ["2-4 suitable job roles inferred from the resume"],
  "resumeSummary": "string (2-3 sentence professional summary)"
}}

Resume:
{resume_text[:5000]}

Return ONLY the raw JSON object. No markdown, no code fences, no explanation."""

    try:
        model = _get_model()
        response = model.generate_content(prompt)
        text = response.text.strip()
        # Strip markdown fences if present
        if text.startswith("```"):
            parts = text.split("```")
            text = parts[1] if len(parts) >= 2 else text
            if text.startswith("json"):
                text = text[4:].strip()
        parsed = json.loads(text.strip())
        if isinstance(parsed, dict):
            logger.info(f"Resume parsed: {len(parsed.get('skills', []))} skills, {len(parsed.get('projects', []))} projects")
            return parsed
        return {}
    except Exception as e:
        logger.error(f"Resume parse error: {e}")
        raise RuntimeError(f"Gemini resume parse failed: {e}") from e


def generate_cover_letter(job: dict, profile: dict) -> str:
    """
    Generate a personalized cover letter for a job using the candidate's profile.
    Returns the cover letter as plain text.
    Raises ValueError if GOOGLE_API_KEY is not set.
    """
    if not GOOGLE_API_KEY:
        raise ValueError("GOOGLE_API_KEY not set — cannot generate cover letter")

    profile_summary = build_profile_summary(profile)

    prompt = f"""You are an expert career coach writing a personalized cover letter for a job application.

Write a concise, professional cover letter (3-4 short paragraphs, ~200 words total).

Rules:
- Open with genuine interest in the specific company and role — reference the company name
- Highlight 2-3 skills from the candidate's profile that directly match the job requirements
- Reference 1 relevant project from their portfolio if applicable
- Close with a confident, brief call to action
- Do NOT use generic openers like "I am writing to express my interest"
- Start directly with the first body paragraph (no salutation, no "Dear Hiring Manager")
- Output ONLY the cover letter text — no headers, no formatting, no explanation

Candidate Profile:
{profile_summary}

Job:
Title: {job.get('title', 'N/A')}
Company: {job.get('company', 'N/A')}
Location: {job.get('location', 'N/A')}
Description: {(job.get('description') or '')[:600]}
Required Skills / Tags: {', '.join(job.get('tags', []))}

Write the cover letter now:"""

    try:
        model = _get_model()
        response = model.generate_content(prompt)
        result = response.text.strip()
        if not result:
            raise ValueError("Gemini returned empty response")
        logger.info(f"Cover letter generated for '{job.get('title')}' at '{job.get('company')}'")
        return result
    except Exception as e:
        logger.error(f"Cover letter generation error: {e}")
        raise


def generate_recruiter_outreach(company: str, role: str, job_description: str, profile: dict) -> str:
    """
    Generate a personalized LinkedIn recruiter outreach message for a job.
    Returns the message as plain text (under 300 chars for LinkedIn connection request note).
    """
    if not GOOGLE_API_KEY:
        raise ValueError("GOOGLE_API_KEY not set")

    profile_summary = build_profile_summary(profile)
    name = profile.get("fullName", "")
    skills = (profile.get("skills") or [])[:4]

    prompt = f"""You are a career coach writing a LinkedIn outreach message from a student to a recruiter/hiring manager.

Write TWO versions:
1. SHORT (under 300 chars) — for LinkedIn connection request note
2. FULL (3-4 sentences, under 600 chars) — for LinkedIn InMail or message after connecting

Rules:
- Be specific about the role and company — no generic templates
- Mention 1-2 relevant skills from the candidate
- Sound human, confident but not desperate
- End with a clear but soft ask (e.g., "open to a quick chat?", "happy to share my resume")
- Do NOT start with "Dear" or "Hello" — jump straight in

Candidate: {name}
Key Skills: {', '.join(skills)}
Target Role: {role} at {company}
Job Context: {job_description[:300]}

Return ONLY a JSON object:
{{"short": "<connection note under 300 chars>", "full": "<inmail message under 600 chars>"}}"""

    try:
        model = _get_model()
        response = model.generate_content(prompt)
        text = response.text.strip()
        if text.startswith("```"):
            parts = text.split("```")
            text = parts[1] if len(parts) >= 2 else text
            if text.startswith("json"):
                text = text[4:].strip()
        result = json.loads(text.strip())
        return result
    except Exception as e:
        logger.error(f"Recruiter outreach error: {e}")
        raise


def tailor_resume_for_job(job: dict, profile: dict) -> dict:
    """
    Analyze gaps between candidate profile and job, suggest specific resume tailoring actions.
    Returns: {summary_tweak, skills_to_highlight, projects_to_emphasize, keywords_to_add, bullet_suggestions}
    """
    if not GOOGLE_API_KEY:
        raise ValueError("GOOGLE_API_KEY not set")

    profile_summary = build_profile_summary(profile)
    tags = job.get("tags") or []
    description = (job.get("description") or "")[:500]

    prompt = f"""You are an expert ATS resume optimizer. Analyze the candidate's profile against the job and give specific, actionable resume tailoring advice.

Be SPECIFIC and PRACTICAL — not generic. Reference actual skills and projects from the profile.

--- CANDIDATE PROFILE ---
{profile_summary}

--- JOB ---
Title: {job.get('title', 'N/A')}
Company: {job.get('company', 'N/A')}
Required Skills/Tags: {', '.join(tags) or 'See description'}
Description: {description}

Return ONLY valid JSON:
{{
  "summary_tweak": "<specific 1-sentence suggestion to tweak resume summary for THIS job>",
  "skills_to_highlight": ["<3-5 skills from candidate profile to push to top of skills section>"],
  "projects_to_emphasize": ["<1-2 project names from profile most relevant to this job, with WHY>"],
  "keywords_to_add": ["<3-5 exact keywords from job description missing from profile but learnable/applicable>"],
  "bullet_suggestions": ["<2-3 specific resume bullet point rewrites using STAR format tailored to this job>"],
  "cover_letter_angle": "<one-sentence unique angle for cover letter based on profile-job overlap>"
}}"""

    try:
        model = _get_model()
        response = model.generate_content(prompt)
        text = response.text.strip()
        if text.startswith("```"):
            parts = text.split("```")
            text = parts[1] if len(parts) >= 2 else text
            if text.startswith("json"):
                text = text[4:].strip()
        result = json.loads(text.strip())
        if isinstance(result, dict):
            return result
        return {}
    except Exception as e:
        logger.error(f"Resume tailor error: {e}")
        raise


def extract_search_keywords(profile_text: str) -> list[str]:
    """
    Legacy: plain text profile → list of keyword strings.
    Used when structured profile is not available.
    """
    if not profile_text or not GOOGLE_API_KEY:
        return []

    try:
        model = _get_model()
        prompt = f"""Analyze the following user profile and extract exactly 5 highly relevant
job search keywords (skills, technologies, or role titles).

Profile:
{profile_text}

Respond ONLY with a JSON array of 5 strings. Example: ["React", "TypeScript", "Node.js", "Frontend", "JavaScript"]"""

        response = model.generate_content(prompt)
        text = response.text.strip()
        if text.startswith("```"):
            parts = text.split("```")
            text = parts[1] if len(parts) >= 2 else text
            if text.startswith("json"):
                text = text[4:].strip()
        keywords = json.loads(text.strip())
        if isinstance(keywords, list) and keywords:
            return [str(k) for k in keywords[:5]]
        return []

    except Exception as e:
        logger.error(f"Keyword extraction error: {e}")
        return []
