import os
import json
import logging
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)

_api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
if _api_key:
    genai.configure(api_key=_api_key)

_model: genai.GenerativeModel | None = None


def _get_model() -> genai.GenerativeModel:
    global _model
    if _model is None:
        _model = genai.GenerativeModel("gemini-2.5-flash")
    return _model


def score_job(job: dict, profile: dict) -> dict:
    """
    Score a job listing against a user profile using Gemini.
    Returns score (0-100), verdict, reason, missing_skills, matching_skills, and urgency signals.
    """
    try:
        skills = profile.get("skills") or []
        target_roles = profile.get("targetRoles") or []
        locations = profile.get("locations") or []
        certifications = profile.get("certifications") or []
        job_types = profile.get("jobTypes") or []
        tags = job.get("tags") or []
        description = (job.get("description") or "")[:600]

        # Build projects section
        projects_text = ""
        projects = profile.get("projects") or []
        if projects:
            proj_lines = []
            for p in projects:
                if isinstance(p, dict) and p.get("name"):
                    proj_lines.append(
                        f"  - {p['name']} | Stack: {p.get('techStack', 'N/A')} | {p.get('description', '')[:100]}"
                    )
            if proj_lines:
                projects_text = "Projects:\n" + "\n".join(proj_lines)

        # Build experience section
        exp_text = ""
        exp_desc = profile.get("experienceDesc", "")
        exp_level = profile.get("experienceLevel", "")
        if exp_desc:
            exp_text = f"Experience ({exp_level}):\n{exp_desc[:300]}"
        elif exp_level:
            exp_text = f"Experience Level: {exp_level}"

        blacklisted = profile.get("blacklisted") or []
        fit_threshold = profile.get("fitThreshold") or 70
        apply_threshold = fit_threshold
        flag_threshold = max(40, fit_threshold - 20)

        # Detect all skills mentioned in job (tags + description combined)
        all_job_skills_hint = ", ".join(tags) if tags else "See description"

        prompt = f"""You are a senior technical recruiter evaluating a STUDENT/FRESHER candidate's fit for a job.

SCORING RUBRIC (total 100 points):
1. Skills Match (40 pts): How many of the job's required skills/technologies does the candidate have?
   - 35-40: Candidate has 80%+ of required skills
   - 25-34: Candidate has 50-79% of required skills
   - 15-24: Candidate has 30-49% of required skills
   - 0-14: Less than 30% skill overlap

2. Role Title Match (20 pts): Does the job title match the candidate's target roles?
   - 18-20: Exact or very close match (e.g., "Frontend Intern" vs "Frontend Engineer Intern")
   - 12-17: Related role (e.g., "Full Stack" vs "Backend")
   - 6-11: Loosely related domain
   - 0-5: Different domain entirely

3. Location Match (15 pts): Does the job location match candidate preferences?
   - 13-15: Exact city match OR both prefer Remote
   - 8-12: "Remote" job when candidate listed any city (remote = flexible)
   - 4-7: Nearby city or hybrid arrangement
   - 0-3: Different city with no remote option

4. Compensation Match (15 pts): Does salary/stipend meet candidate's minimum?
   - 13-15: Salary clearly meets or exceeds minimum
   - 8-12: Salary not mentioned but role type suggests it meets minimum
   - 4-7: Salary mentioned but slightly below minimum
   - 0-3: Salary clearly below minimum

5. Experience & Education Fit (10 pts): Does candidate's level, degree, projects fit?
   - 8-10: Role explicitly targets freshers/students, projects are relevant
   - 5-7: Reasonable fit for candidate's level
   - 2-4: Role may be too senior or requires specific degree not held
   - 0-1: Clear mismatch (requires 3+ years for a fresher)

VERDICT THRESHOLDS (use candidate's threshold={fit_threshold}):
- score >= {apply_threshold} → "apply"
- score >= {flag_threshold} → "flag"
- score < {flag_threshold} → "skip"

BLACKLIST CHECK: If company is in blacklisted list → score=0, verdict="skip"

IMPORTANT RULES:
- Be REALISTIC and STRICT — don't over-inflate scores
- If salary is not mentioned, assume it might meet minimum (neutral, 8/15)
- "Remote" location is a positive signal for any location preference
- For freshers/students, extra credit if job says "fresher welcome", "0-1 years", "intern"
- Extract ONLY skills that are genuinely in the job description/tags

--- CANDIDATE PROFILE ---
Name: {profile.get('fullName') or 'Candidate'}
Skills: {', '.join(skills) or 'None listed'}
Certifications: {', '.join(certifications) or 'None'}
Target Roles: {', '.join(target_roles) or 'Not specified'}
Preferred Locations: {', '.join(locations) or 'Any'}
Job Types: {', '.join(job_types) or 'Any'}
Min Stipend/Salary: {profile.get('minStipend') or 'Not specified'}
College: {profile.get('college') or 'N/A'} | Degree: {profile.get('degree') or 'N/A'} | CGPA: {profile.get('cgpa') or 'N/A'}
{exp_text}
{projects_text}
Resume Summary: {profile.get('resumeSummary') or 'Not provided'}
Blacklisted: {', '.join(blacklisted) or 'None'}

--- JOB LISTING ---
Title: {job.get('title') or 'N/A'}
Company: {job.get('company') or 'N/A'}
Location: {job.get('location') or 'N/A'}
Salary/Stipend: {job.get('salary') or 'Not mentioned'}
Required Skills/Tags: {all_job_skills_hint}
Description: {description}

Return ONLY valid JSON, no markdown, no extra text:
{{
  "score": <integer 0-100>,
  "reason": "<one specific sentence explaining the PRIMARY reason for this score>",
  "verdict": "<exactly 'apply', 'flag', or 'skip'>",
  "missing_skills": ["<skills clearly required in job but absent from candidate profile>"],
  "matching_skills": ["<skills present in BOTH job requirements AND candidate profile>"],
  "urgency_signals": ["<any closing dates, deadline mentions, or 'urgent' keywords found in description — empty array if none>"]
}}"""

        model = _get_model()
        response = model.generate_content(prompt)
        response_text = response.text.strip()

        # Strip markdown code blocks if present
        if response_text.startswith("```"):
            lines = response_text.split("\n")
            # remove first and last fence lines
            inner = []
            in_block = False
            for line in lines:
                if line.startswith("```") and not in_block:
                    in_block = True
                    continue
                if line.startswith("```") and in_block:
                    break
                if in_block:
                    inner.append(line)
            response_text = "\n".join(inner).strip()

        result = json.loads(response_text)

        score = max(0, min(100, int(result.get("score", 0))))
        verdict = str(result.get("verdict", "skip")).lower()
        if verdict not in ("apply", "flag", "skip"):
            verdict = "apply" if score >= apply_threshold else ("flag" if score >= flag_threshold else "skip")

        return {
            "score": score,
            "reason": str(result.get("reason", "")),
            "verdict": verdict,
            "missing_skills": result.get("missing_skills", []),
            "matching_skills": result.get("matching_skills", []),
            "urgency_signals": result.get("urgency_signals", []),
        }

    except Exception as e:
        logger.error(f"Scoring error for job '{job.get('title', '?')}': {e}")
        return {
            "score": 0,
            "reason": "Scoring failed",
            "verdict": "skip",
            "missing_skills": [],
            "matching_skills": [],
            "urgency_signals": [],
        }
