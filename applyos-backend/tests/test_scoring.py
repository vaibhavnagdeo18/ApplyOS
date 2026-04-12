"""
Unit tests for the hybrid scoring pipeline.
Run with:  cd applyos-backend && python -m pytest tests/ -v

These tests do NOT call Gemini/TinyFish — they validate the rule-based layers only.
The LLM layer is implicitly skipped when GOOGLE_API_KEY is not set (fallback to 0).
"""
import sys
import os

# Make sure the parent package is importable when running from the repo root
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from scoring.hybrid import score_job_hybrid, clear_cache


# ── Fixtures ─────────────────────────────────────────────────────────────────

def _job(title="Frontend Engineer", company="Acme", tags=None, description="",
         location="Remote") -> dict:
    return {
        "title": title,
        "company": company,
        "tags": tags or [],
        "description": description,
        "location": location,
    }


def _profile(skills=None, target_roles=None, blacklisted=None,
             blacklist_keywords=None, locations=None,
             fit_threshold=70) -> dict:
    return {
        "skills":            skills or [],
        "targetRoles":       target_roles or [],
        "blacklisted":       blacklisted or [],
        "blacklist_keywords": blacklist_keywords or [],
        "locations":         locations or ["Remote"],
        "fitThreshold":      fit_threshold,
    }


def setup_function():
    """Clear in-memory score cache before each test."""
    clear_cache()


# ── test_blacklist_filter ─────────────────────────────────────────────────────

class TestBlacklistFilter:
    def test_blacklisted_company_scores_zero(self):
        job     = _job(company="ToxicCorp")
        profile = _profile(blacklisted=["toxiccorp"])
        result  = score_job_hybrid(job, profile)
        assert result["score"] == 0, "Blacklisted company must score 0"
        assert result["verdict"] == "skip"
        assert result["layer"] == "hard_filter"

    def test_blacklisted_company_partial_match(self):
        """Blacklist entry 'evil' should match company 'Evil Inc'."""
        job     = _job(company="Evil Inc")
        profile = _profile(blacklisted=["evil"])
        result  = score_job_hybrid(job, profile)
        assert result["score"] == 0
        assert result["layer"] == "hard_filter"

    def test_non_blacklisted_company_passes(self):
        """Company not in blacklist should not be filtered at layer 1."""
        job     = _job(company="GoodCo", tags=["python", "react"])
        profile = _profile(skills=["python", "react"], blacklisted=["badcorp"])
        result  = score_job_hybrid(job, profile)
        assert result["score"] > 0, "Non-blacklisted company should pass layer 1"
        assert result["layer"] != "hard_filter"

    def test_blacklisted_keyword_in_title(self):
        """Keyword blacklist on job title."""
        job     = _job(title="Senior Sales Engineer")
        profile = _profile(blacklist_keywords=["sales"])
        result  = score_job_hybrid(job, profile)
        assert result["score"] == 0
        assert result["layer"] == "hard_filter"

    def test_blacklisted_keyword_not_in_title_passes(self):
        job     = _job(title="Frontend Engineer", tags=["react"])
        profile = _profile(skills=["react"], blacklist_keywords=["sales"])
        result  = score_job_hybrid(job, profile)
        assert result["score"] > 0

    def test_empty_blacklists_do_not_filter(self):
        job     = _job(company="AnyCompany", tags=["python"])
        profile = _profile(skills=["python"], blacklisted=[], blacklist_keywords=[])
        result  = score_job_hybrid(job, profile)
        assert result["layer"] != "hard_filter"


# ── test_skill_match_score ────────────────────────────────────────────────────

class TestSkillMatchScore:
    def test_exact_skill_overlap_scores_correctly(self):
        """3 matching skills → 30 pts from skill layer (10 pts each, cap 50)."""
        job     = _job(tags=["python", "react", "typescript"])
        profile = _profile(skills=["python", "react", "typescript"], fit_threshold=999)
        result  = score_job_hybrid(job, profile)
        # Without LLM (test env has no Gemini key), skill_match drives the score
        breakdown = result.get("score_breakdown", {})
        assert breakdown.get("skill_match", 0) >= 30, "3 matching skills should give ≥ 30 pts"

    def test_no_skill_overlap_low_score(self):
        job     = _job(tags=["java", "spring", "hibernate"])
        profile = _profile(skills=["react", "typescript", "css"])
        result  = score_job_hybrid(job, profile)
        assert result["score"] < 30, "Zero skill overlap should produce low score"

    def test_skill_score_capped_at_50(self):
        """Even 10 matching skills, the skill layer should never exceed 50 pts."""
        many_skills = ["python", "react", "typescript", "node", "postgres",
                       "docker", "aws", "graphql", "redis", "go"]
        job     = _job(tags=many_skills)
        profile = _profile(skills=many_skills, fit_threshold=999)
        result  = score_job_hybrid(job, profile)
        breakdown = result.get("score_breakdown", {})
        assert breakdown.get("skill_match", 0) <= 50, "Skill score must be capped at 50"

    def test_partial_overlap_proportional(self):
        """2 of 4 job skills matched → 20 pts from skill layer."""
        job     = _job(tags=["python", "django", "postgresql", "redis"])
        profile = _profile(skills=["python", "django"], fit_threshold=999)
        result  = score_job_hybrid(job, profile)
        breakdown = result.get("score_breakdown", {})
        assert breakdown.get("skill_match", 0) == 20

    def test_title_bonus_applied(self):
        """
        A target role that exactly appears in the job title gives +5 bonus.
        Use "designer" vs "developer" — no shared 4+ char words.
        """
        job_with_match    = _job(title="UI Designer", tags=["figma"])
        job_without_match = _job(title="iOS Developer", tags=["figma"])
        profile = _profile(skills=["figma"], target_roles=["designer"], fit_threshold=999)

        r_match    = score_job_hybrid(job_with_match,    profile)
        r_no_match = score_job_hybrid(job_without_match, profile)

        sm_match    = r_match.get("score_breakdown", {}).get("skill_match", 0)
        sm_no_match = r_no_match.get("score_breakdown", {}).get("skill_match", 0)
        assert sm_match >= sm_no_match + 5, "Title match should give +5 bonus to skill_match"

    def test_match_skills_populated(self):
        job     = _job(tags=["python", "react", "java"])
        profile = _profile(skills=["python", "react"])
        result  = score_job_hybrid(job, profile)
        assert "python" in result["match_skills"] or "react" in result["match_skills"]

    def test_missing_skills_populated(self):
        job     = _job(tags=["python", "rust", "go"])
        profile = _profile(skills=["python"])
        result  = score_job_hybrid(job, profile)
        missing = [s.lower() for s in result["missing_skills"]]
        assert "rust" in missing or "go" in missing


# ── test_verdict ──────────────────────────────────────────────────────────────

class TestVerdict:
    def test_high_score_apply_verdict(self):
        """Score ≥ threshold with many skills should produce 'apply'."""
        many = ["python", "react", "typescript", "node", "postgres"]
        job     = _job(tags=many)
        profile = _profile(skills=many, fit_threshold=40)
        result  = score_job_hybrid(job, profile)
        assert result["verdict"] == "apply"

    def test_zero_score_skip_verdict(self):
        job     = _job(company="Blacklisted")
        profile = _profile(blacklisted=["blacklisted"])
        result  = score_job_hybrid(job, profile)
        assert result["verdict"] == "skip"
