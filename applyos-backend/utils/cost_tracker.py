"""
Cost per application run tracker.

Tracks: estimated Gemini API token costs + TinyFish credit consumption per run.
Used for the unit economics slide in the investor pitch:
  "At 1,000 users Pro plan, our blended COGS is $X/user/month, yielding Y% gross margin."

Firestore migration path: replace _run_costs dict with Firestore collection "run_costs".
"""
import threading
from datetime import datetime, timezone

_lock = threading.Lock()

# { run_id: cost_record }
_run_costs: dict[str, dict] = {}

# ── Pricing constants ─────────────────────────────────────────────────────────
# Gemini 2.5 Flash: ~$0.075/1M input tokens, ~$0.30/1M output tokens (as of Apr 2026)
_GEMINI_PER_1K_INPUT  = 0.000075
_GEMINI_PER_1K_OUTPUT = 0.000300

# Fireworks AI — LLaMA 3.1 8B Instruct: $0.20/1M tokens in+out (Apr 2026)
FIREWORKS_LLAMA_8B_COST_PER_1M_INPUT  = 0.20   # USD per 1M input tokens
FIREWORKS_LLAMA_8B_COST_PER_1M_OUTPUT = 0.20   # USD per 1M output tokens
_FIREWORKS_PER_TOKEN_INPUT  = FIREWORKS_LLAMA_8B_COST_PER_1M_INPUT  / 1_000_000
_FIREWORKS_PER_TOKEN_OUTPUT = FIREWORKS_LLAMA_8B_COST_PER_1M_OUTPUT / 1_000_000

# TinyFish: approximate credit cost per browsing session
_TINYFISH_PER_RUN = 0.05   # $0.05 per browse session

# Approximate tokens per pipeline call type
_TOKENS_PER_SCORE_CALL        = 800   # ~600 input + 200 output
_TOKENS_PER_COVER_LETTER      = 1500  # ~800 input + 700 output
_TOKENS_PER_QUERY_PERSONALIZE = 400
_TOKENS_PER_FIREWORKS_SCORE   = 650   # ~500 input + 150 output (shorter prompt)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


# ── Run lifecycle ─────────────────────────────────────────────────────────────

def init_run_cost(run_id: str, user_id: str, platform: str) -> None:
    """Initialize a cost record when a new agent run starts."""
    with _lock:
        _run_costs[run_id] = {
            "run_id":                       run_id,
            "user_id":                      user_id,
            "platform":                     platform,
            "jobs_found":                   0,
            "jobs_scored":                  0,
            "llm_score_calls":              0,   # Gemini scoring calls
            "fireworks_score_calls":        0,   # Fireworks scoring calls
            "cover_letter_calls":           0,
            "query_personalize_calls":      0,
            "tinyfish_runs":                1,
            "estimated_input_tokens":       0.0,
            "estimated_output_tokens":      0.0,
            "fireworks_input_tokens":       0,
            "fireworks_output_tokens":      0,
            "tinyfish_cost_usd":            _TINYFISH_PER_RUN,
            "llm_cost_usd":                 0.0,  # Gemini
            "fireworks_cost_usd":           0.0,
            "total_cost_usd":               _TINYFISH_PER_RUN,
            "cost_per_application":         None,
            "started_at":                   _now(),
            "completed_at":                 None,
        }


def record_score_calls(run_id: str, count: int = 1) -> None:
    """Record Gemini scoring calls (call once after batch scoring)."""
    with _lock:
        rec = _run_costs.get(run_id)
        if not rec:
            return
        rec["llm_score_calls"] += count
        inp = count * _TOKENS_PER_SCORE_CALL * 0.75
        out = count * _TOKENS_PER_SCORE_CALL * 0.25
        _add_tokens(rec, inp, out)


def record_fireworks_score_call(run_id: str, input_tokens: int = 0, output_tokens: int = 0) -> None:
    """
    Record a Fireworks AI scoring call with actual token counts from the API response.
    Falls back to estimates if token counts not available.
    """
    if not input_tokens:
        input_tokens  = int(_TOKENS_PER_FIREWORKS_SCORE * 0.77)
        output_tokens = int(_TOKENS_PER_FIREWORKS_SCORE * 0.23)
    with _lock:
        rec = _run_costs.get(run_id)
        if not rec:
            return
        rec["fireworks_score_calls"]  += 1
        rec["fireworks_input_tokens"] += input_tokens
        rec["fireworks_output_tokens"] += output_tokens
        fw_cost = (input_tokens  * _FIREWORKS_PER_TOKEN_INPUT
                 + output_tokens * _FIREWORKS_PER_TOKEN_OUTPUT)
        rec["fireworks_cost_usd"] += fw_cost
        rec["total_cost_usd"]      = (
            rec["tinyfish_cost_usd"]
            + rec["llm_cost_usd"]
            + rec["fireworks_cost_usd"]
        )


def record_cover_letter_call(run_id: str) -> None:
    with _lock:
        rec = _run_costs.get(run_id)
        if not rec:
            return
        rec["cover_letter_calls"] += 1
        inp = _TOKENS_PER_COVER_LETTER * 0.55
        out = _TOKENS_PER_COVER_LETTER * 0.45
        _add_tokens(rec, inp, out)


def record_query_personalize(run_id: str) -> None:
    with _lock:
        rec = _run_costs.get(run_id)
        if not rec:
            return
        rec["query_personalize_calls"] += 1
        inp = _TOKENS_PER_QUERY_PERSONALIZE * 0.7
        out = _TOKENS_PER_QUERY_PERSONALIZE * 0.3
        _add_tokens(rec, inp, out)


def _add_tokens(rec: dict, inp: float, out: float) -> None:
    """Add Gemini token counts and recompute costs (must be called under _lock)."""
    rec["estimated_input_tokens"]  += inp
    rec["estimated_output_tokens"] += out
    llm = (inp / 1000) * _GEMINI_PER_1K_INPUT + (out / 1000) * _GEMINI_PER_1K_OUTPUT
    rec["llm_cost_usd"]   += llm
    rec["total_cost_usd"]  = (
        rec["tinyfish_cost_usd"]
        + rec["llm_cost_usd"]
        + rec.get("fireworks_cost_usd", 0.0)
    )


def finalize_run_cost(run_id: str, jobs_found: int, jobs_scored: int) -> None:
    """Finalize cost record when run completes."""
    with _lock:
        rec = _run_costs.get(run_id)
        if not rec:
            return
        rec["jobs_found"]   = jobs_found
        rec["jobs_scored"]  = jobs_scored
        rec["completed_at"] = _now()
        if jobs_scored > 0:
            rec["cost_per_application"] = round(rec["total_cost_usd"] / jobs_scored, 4)


# ── Read helpers ──────────────────────────────────────────────────────────────

def get_run_cost(run_id: str) -> dict | None:
    with _lock:
        r = _run_costs.get(run_id)
        return dict(r) if r else None


def get_user_cost_stats(user_id: str) -> dict:
    """Per-user cost summary for the user-facing costs endpoint."""
    with _lock:
        user_runs = [dict(r) for r in _run_costs.values() if r.get("user_id") == user_id]
    if not user_runs:
        return {
            "total_runs": 0, "total_cost_usd": 0.0,
            "avg_cost_per_run": None, "avg_cost_per_application": None,
            "recent_runs": [],
        }
    total_cost = sum(r["total_cost_usd"] for r in user_runs)
    jobs_total = sum(r["jobs_scored"] for r in user_runs)
    return {
        "total_runs":               len(user_runs),
        "total_cost_usd":           round(total_cost, 4),
        "avg_cost_per_run":         round(total_cost / len(user_runs), 4),
        "avg_cost_per_application": round(total_cost / jobs_total, 4) if jobs_total > 0 else None,
        "recent_runs": sorted(
            [
                {
                    "run_id":               r["run_id"],
                    "platform":             r.get("platform"),
                    "jobs_scored":          r.get("jobs_scored", 0),
                    "total_cost_usd":       round(r.get("total_cost_usd", 0), 4),
                    "cost_per_application": r.get("cost_per_application"),
                    "started_at":           r.get("started_at"),
                }
                for r in user_runs
            ],
            key=lambda x: x.get("started_at", ""),
            reverse=True,
        )[:10],
    }


def get_all_cost_stats() -> dict:
    """Admin-level aggregate costs across ALL users (for pitch deck unit economics)."""
    with _lock:
        all_runs = [dict(r) for r in _run_costs.values()]
    if not all_runs:
        return {
            "total_runs": 0, "total_cost_usd": 0.0,
            "avg_cost_per_run": None, "avg_cost_per_application": None,
            "total_users": 0, "total_jobs_scored": 0,
            "projected_monthly_at_100_users": None,
        }
    total_cost = sum(r["total_cost_usd"] for r in all_runs)
    jobs_total = sum(r["jobs_scored"] for r in all_runs)
    users      = set(r.get("user_id") for r in all_runs)
    avg_per_user = total_cost / max(len(users), 1)
    return {
        "total_runs":                       len(all_runs),
        "total_cost_usd":                   round(total_cost, 4),
        "total_users":                      len(users),
        "total_jobs_scored":                jobs_total,
        "avg_cost_per_run":                 round(total_cost / len(all_runs), 4),
        "avg_cost_per_application":         round(total_cost / jobs_total, 4) if jobs_total > 0 else None,
        "projected_monthly_at_100_users":   round(avg_per_user * 100, 2),
    }
