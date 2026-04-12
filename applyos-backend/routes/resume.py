import io
import os
import logging
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from middleware.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter()


def _extract_text(file_bytes: bytes, filename: str, content_type: str) -> str:
    """Extract plain text from PDF, DOCX, or TXT file bytes."""
    fname = (filename or "").lower()
    ctype = (content_type or "").lower()

    if fname.endswith(".pdf") or "pdf" in ctype:
        try:
            import pdfplumber
            with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
                pages = [p.extract_text() or "" for p in pdf.pages]
            return "\n".join(pages)
        except ImportError:
            raise HTTPException(status_code=500, detail="pdfplumber not installed. Run: pip install pdfplumber")
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"PDF parse error: {e}")

    if fname.endswith(".docx") or "word" in ctype or "officedocument" in ctype:
        try:
            import docx as python_docx
            doc = python_docx.Document(io.BytesIO(file_bytes))
            return "\n".join(p.text for p in doc.paragraphs if p.text.strip())
        except ImportError:
            raise HTTPException(status_code=500, detail="python-docx not installed. Run: pip install python-docx")
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"DOCX parse error: {e}")

    if fname.endswith(".txt") or "text/plain" in ctype:
        return file_bytes.decode("utf-8", errors="replace")

    raise HTTPException(
        status_code=400,
        detail="Unsupported file type. Please upload a PDF, DOCX, or TXT file."
    )


@router.post("/parse-resume")
async def parse_resume(file: UploadFile = File(...)):
    """
    Upload a resume (PDF / DOCX / TXT) and get back a structured UserProfile JSON.
    The frontend merges this into the profile form to auto-fill fields.
    """
    from llm import parse_resume_to_profile

    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided.")

    file_bytes = await file.read()
    if len(file_bytes) > 6 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large. Max 6 MB.")

    text = _extract_text(file_bytes, file.filename, file.content_type or "")
    if not text.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from file. Is it a scanned image PDF?")

    logger.info(f"Parsing resume: {file.filename}, {len(text)} chars extracted")
    try:
        profile = parse_resume_to_profile(text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    if not profile:
        raise HTTPException(status_code=500, detail="Gemini returned an empty response. Check GEMINI_API_KEY in Render env vars.")

    return {
        "profile": profile,
        "chars_extracted": len(text),
    }


@router.post("/upload-resume")
async def upload_resume(
    file: UploadFile = File(...),
    user_id: str = Depends(get_current_user),
):
    """
    Save the raw resume file for later use by TinyFish (auto-fill forms).
    Stored as {user_id}_resume.{ext} to prevent user cross-contamination.
    Returns the saved path.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided.")

    file_bytes = await file.read()
    if len(file_bytes) > 6 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large. Max 6 MB.")

    fname = (file.filename or "resume").lower()
    if fname.endswith(".pdf"):
        ext = "pdf"
    elif fname.endswith(".docx"):
        ext = "docx"
    elif fname.endswith(".txt"):
        ext = "txt"
    else:
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload PDF, DOCX, or TXT.")

    # Scope to user_id so concurrent users never overwrite each other
    safe_uid = user_id.replace("/", "_").replace("..", "_")
    save_dir = os.getenv("RESUME_UPLOAD_DIR", "/tmp/applyos_resumes")
    os.makedirs(save_dir, exist_ok=True)
    save_path = os.path.join(save_dir, f"{safe_uid}_resume.{ext}")

    with open(save_path, "wb") as f:
        f.write(file_bytes)

    logger.info(f"Resume saved: {save_path} ({len(file_bytes)} bytes) for user={user_id}")
    return {
        "saved_path": save_path,
        "filename":   f"{safe_uid}_resume.{ext}",
        "size_bytes": len(file_bytes),
    }
