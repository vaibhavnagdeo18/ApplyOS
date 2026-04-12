import logging
import threading
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from middleware.auth import get_current_user
from services.gemini_scorer import score_job

# In-memory store for user-edited cover letters: (user_id, job_url) → full text
# Survives within a server session; frontend localStorage is the durable store.
_edited_cover_letters: dict[tuple, str] = {}
_cl_lock = threading.Lock()

logger = logging.getLogger(__name__)
router = APIRouter()

class ScoreRequest(BaseModel):
    jobs: List[Dict[str, Any]]
    profile: Dict[str, Any]

@router.post("/score-jobs")
async def score_jobs_endpoint(request: ScoreRequest, user_id: str = Depends(get_current_user)):
    scored_jobs = []
    apply_count = 0
    flag_count = 0
    skip_count = 0
    
    for job in request.jobs:
        score_result = score_job(job, request.profile)
        
        # Add score result fields directly onto job object
        job["score"] = score_result.get("score", 0)
        job["reason"] = score_result.get("reason", "Scoring failed")
        job["verdict"] = score_result.get("verdict", "skip")
        job["missing_skills"] = score_result.get("missing_skills", [])
        job["matching_skills"] = score_result.get("matching_skills", [])
        job["urgency_signals"] = score_result.get("urgency_signals", [])
        
        scored_jobs.append(job)
        
        verdict = job["verdict"]
        if verdict == "apply":
            apply_count += 1
        elif verdict == "flag":
            flag_count += 1
        else:
            skip_count += 1
            
    # Sort results by score descending
    scored_jobs.sort(key=lambda x: x.get("score", 0), reverse=True)

    return {
        "scored_jobs": scored_jobs,
        "total": len(scored_jobs),
        "apply_count": apply_count,
        "flag_count": flag_count,
        "skip_count": skip_count
    }


class CoverLetterRequest(BaseModel):
    job: Dict[str, Any]
    profile: Dict[str, Any]


@router.post("/generate-cover-letter")
async def generate_cover_letter_endpoint(request: CoverLetterRequest, user_id: str = Depends(get_current_user)):
    """Generate a personalized cover letter for a single job listing."""
    from llm import generate_cover_letter
    try:
        letter = generate_cover_letter(request.job, request.profile)
        return {"letter": letter, "success": True}
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"Cover letter endpoint error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate cover letter: {str(e)}")


class RecruiterOutreachRequest(BaseModel):
    job: Dict[str, Any]
    profile: Dict[str, Any]


@router.post("/recruiter-outreach")
async def recruiter_outreach_endpoint(request: RecruiterOutreachRequest, user_id: str = Depends(get_current_user)):
    """Generate personalized LinkedIn recruiter outreach messages for a job."""
    from llm import generate_recruiter_outreach
    try:
        job = request.job
        result = generate_recruiter_outreach(
            company=job.get("company", ""),
            role=job.get("title", ""),
            job_description=job.get("description", ""),
            profile=request.profile,
        )
        return {"outreach": result, "success": True}
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"Recruiter outreach endpoint error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate outreach: {str(e)}")


class CoverLetterPatchRequest(BaseModel):
    job_url: str
    cover_letter: str


@router.patch("/runs/{run_id}/cover-letter")
async def patch_cover_letter(
    run_id: str,
    request: CoverLetterPatchRequest,
    user_id: str = Depends(get_current_user),
):
    """
    Persist a user-edited cover letter back to the agent session and to the
    in-memory edited-letters store. Non-fatal if the session has expired.
    """
    from main import get_session

    # 1. Update the job in the live session (so re-polls see the edited preview)
    state = get_session(run_id)
    if state.get("status") != "not_found":
        for job in state.get("jobs", []):
            if job.get("url") == request.job_url:
                job["cover_letter_preview"] = request.cover_letter[:80]
                job["cover_letter_full"] = request.cover_letter
                break

    # 2. Store in per-user dict for cross-session retrieval
    key = (user_id, request.job_url)
    with _cl_lock:
        _edited_cover_letters[key] = request.cover_letter

    return {"success": True}


@router.get("/cover-letters")
async def get_edited_cover_letters(user_id: str = Depends(get_current_user)):
    """Return all user-edited cover letters keyed by job_url."""
    with _cl_lock:
        return {
            url: text
            for (uid, url), text in _edited_cover_letters.items()
            if uid == user_id
        }


class ResumeTailorRequest(BaseModel):
    job: Dict[str, Any]
    profile: Dict[str, Any]


@router.post("/tailor-resume")
async def tailor_resume_endpoint(request: ResumeTailorRequest, user_id: str = Depends(get_current_user)):
    """Get specific resume tailoring suggestions for a job listing."""
    from llm import tailor_resume_for_job
    try:
        result = tailor_resume_for_job(request.job, request.profile)
        return {"suggestions": result, "success": True}
    except ValueError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        logger.error(f"Resume tailor endpoint error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to tailor resume: {str(e)}")
