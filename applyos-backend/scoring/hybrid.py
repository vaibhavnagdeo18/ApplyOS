"""
Hybrid job scoring pipeline — 4 layers:

  Layer 1: Hard filters (blacklist keyword/company, location) — instant, free
  Layer 2: Skill match score (0-50 pts)                      — instant, free
  Layer 3: LLM semantic enrichment (0-50 pts)                — ~1.5s, cached
  Layer 4: User preference boost/penalty                     — instant, free

Only jobs that survive Layer 1 and score ≥ MIN_LLM_SCORE in Layer 2 get an LLM call.
LLM results are cached in-memory keyed by a hash of (description + top skills).
"""
import hashlib
import logging
from typing import Optional

logger = logging.getLogger(__name__)

# In-memory LLM score cache: {cache_key: llm_result_dict}
_score_cache: dict[str, dict] = {}

# Minimum Layer-2 skill score to justify an LLM call
MIN_LLM_SCORE = 20


def _normalize_list(raw) -> list[str]:
    """Accept str, list, or None — always return a list of lowercase trimmed strings."""
    if not raw:
        return []
    if isinstance(raw, str):
        return [s.strip().lower() for s in raw.split(",") if s.strip()]
    return [str(s).strip().lower() for s in raw if s]


def _description_cache_key(job: dict) -> str:
    """Stable 12-char hash of job description + top tags for cache lookup."""
    desc = (job.get("description") or "")[:500]
    tags = ",".join((job.get("tags") or [])[:10])
    payload = f"{desc}||{tags}"
    return hashlib.md5(payload.encode()).hexdigest()[:12]


def score_job_hybrid(job: dict, profile: dict, user_id: str = "") -> dict:
    """
    Score a job listing against a user profile using the 4-layer hybrid pipeline.

    Returns:
        {
            score: int (0-100),
            reason: str,
            verdict: "apply" | "flag" | "skip",
            match_skills: list[str],
            missing_skills: list[str],
            score_breakdown: {skill_match, llm_semantic, preference_boost},
            layer: str  (which layer determined the final score)
        }
    """
    fit_threshold = int(profile.get("fitThreshold") or 70)
    apply_threshold = fit_threshold
    flag_threshold = max(40, fit_threshold - 20)

    def make_result(score, reason, match=None, missing=None, breakdown=None, layer="unknown"):
        s = max(0, min(100, int(score)))
        if s >= apply_threshold:
            verdict = "apply"
        elif s >= flag_threshold:
            verdict = "flag"
        else:
            verdict = "skip"
        return {
            "score": s,
            "reason": reason,
            "verdict": verdict,
            "match_skills": match or [],
            "missing_skills": missing or [],
            "score_breakdown": breakdown or {},
            "layer": layer,
        }

    title = (job.get("title") or "").lower()
    company = (job.get("company") or "").lower().strip()
    job_location = (job.get("location") or "").lower()

    # ── Layer 1: Hard filters ──────────────────────────────────────────────
    # 1a. Blacklisted companies
    blacklisted_companies = _normalize_list(profile.get("blacklisted") or profile.get("blacklist_companies"))
    if company and any(b and b in company for b in blacklisted_companies if b):
        return make_result(0, f"Company '{job.get('company')}' is blacklisted", layer="hard_filter")

    # 1b. Blacklisted keywords in title
    blacklist_keywords = _normalize_list(profile.get("blacklist_keywords"))
    if blacklist_keywords and any(kw and kw in title for kw in blacklist_keywords if kw):
        matched_kw = next((kw for kw in blacklist_keywords if kw and kw in title), "")
        return make_result(0, f"Blacklisted keyword '{matched_kw}' in job title", layer="hard_filter")

    # ── Layer 2: Skill match (0-50 pts) ───────────────────────────────────
    user_skills = set(_normalize_list(profile.get("skills")))
    # Job skills come from tags + infer from description
    job_tags = set(_normalize_list(job.get("tags") or []))

    overlap = user_skills & job_tags
    skill_score = min(50, len(overlap) * 10)  # 10 pts per matching skill, cap 50

    # Title match bonus (up to +5)
    target_roles = _normalize_list(profile.get("targetRoles"))
    title_bonus = 0
    if target_roles:
        for role in target_roles:
            if role and (role in title or any(word in title for word in role.split() if len(word) > 3)):
                title_bonus = 5
                break

    skill_score = min(50, skill_score + title_bonus)
    missing_skills = list(job_tags - user_skills)[:8]

    # Skip LLM entirely for very low skill overlap
    if skill_score < MIN_LLM_SCORE and not target_roles:
        return make_result(
            skill_score,
            f"Low skill overlap ({len(overlap)}/{len(job_tags)} skills matched)",
            match=list(overlap),
            missing=missing_skills,
            breakdown={"skill_match": skill_score, "llm_semantic": 0, "preference_boost": 0},
            layer="skill_match",
        )

    # ── Layer 3: LLM semantic enrichment (0-50 pts, cached) ───────────────
    llm_data: Optional[dict] = None
    cache_key = _description_cache_key(job)

    if cache_key in _score_cache:
        llm_data = _score_cache[cache_key]
        logger.debug(f"[hybrid_score] cache hit for key {cache_key}")
    else:
        try:
            # Fireworks (llama-v3p1-8b) when FIREWORKS_API_KEY is set — faster + cheaper.
            # score_job_fireworks() auto-falls back to Gemini if key is absent or call fails.
            from llm import score_job_fireworks as _llm_score
            raw = _llm_score(job, profile)
            # LLM returns 0-100; map to 0-50 for this layer
            semantic = max(0, min(50, int(raw.get("score", 0)) // 2))
            llm_data = {
                "semantic_score": semantic,
                "reason":         raw.get("reason", ""),
                "missing_skills": raw.get("missing_skills", []),
                "match_skills":   raw.get("matching_skills", []),
            }
            _score_cache[cache_key] = llm_data
        except Exception as e:
            logger.warning(f"[hybrid_score] LLM call failed: {e}. Using skill score only.")
            llm_data = {
                "semantic_score": 0,
                "reason":         "AI scoring unavailable — using skill match only",
                "missing_skills": missing_skills,
                "match_skills":   list(overlap),
            }

    semantic_score = llm_data.get("semantic_score", 0)
    combined_missing = list({*llm_data.get("missing_skills", []), *missing_skills})[:8]
    combined_match = list({*llm_data.get("match_skills", []), *[s for s in overlap]})

    # ── Layer 4: User preference boost/penalty ─────────────────────────────

    boost = 0

    # 4a. Explicit preferred companies from profile
    preferred_companies = _normalize_list(profile.get("preferredCompanies"))
    if preferred_companies and company and any(p and p in company for p in preferred_companies if p):
        boost += 10

    # 4b. Location preference check
    user_locations = _normalize_list(profile.get("locations"))
    if user_locations:
        is_remote = "remote" in job_location or "work from home" in job_location or "wfh" in job_location
        loc_match = is_remote or any(ul and ul in job_location for ul in user_locations if ul)
        if not loc_match:
            boost -= 10  # penalty for location mismatch

    # 4c. Learned preference signals from correction history (data flywheel)
    #     Requires ≥5 user corrections before activating.
    if user_id:
        try:
            from utils.outcomes import get_preference_signals
            prefs = get_preference_signals(user_id)
            if prefs:
                if company and any(ac and ac in company for ac in prefs.get("approved_companies", []) if ac):
                    boost += 8   # user has historically approved this company
                elif company and any(dc and dc in company for dc in prefs.get("dismissed_companies", []) if dc):
                    boost -= 8   # user has historically dismissed this company
        except Exception:
            pass  # never let preference learning break the scorer

    final_score = skill_score + semantic_score + boost

    raw_reason = llm_data.get("reason") or ""
    _error_phrases = ("scoring failed", "scoring unavailable", "ai scoring unavailable", "unavailable")
    if semantic_score == 0 or not raw_reason or any(p in raw_reason.lower() for p in _error_phrases):
        # LLM didn't contribute — build a plain skill-match reason instead
        if overlap:
            reason = f"{len(overlap)} skill(s) matched: {', '.join(list(overlap)[:4])}"
        else:
            reason = "No direct skill overlap — low relevance for this role"
    else:
        reason = raw_reason

    breakdown = {
        "skill_match": skill_score,
        "llm_semantic": semantic_score,
        "preference_boost": boost,
    }

    return make_result(
        final_score,
        reason,
        match=combined_match,
        missing=combined_missing,
        breakdown=breakdown,
        layer="hybrid",
    )


def clear_cache():
    """Clear the in-memory LLM score cache (useful in tests)."""
    _score_cache.clear()
