"""
Daily digest email via Resend.
Requires: RESEND_API_KEY in .env and pip install resend

Usage (from a cron endpoint or APScheduler job):
    from notifications.digest import send_daily_digest
    send_daily_digest("user@example.com", stats)
"""
import os
import logging
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

RESEND_API_KEY = os.getenv("RESEND_API_KEY", "")
FROM_EMAIL = os.getenv("DIGEST_FROM_EMAIL", "ApplyOS <digest@applyos.app>")
APP_URL = os.getenv("APP_URL", "http://localhost:5173")


def send_daily_digest(user_email: str, stats: dict) -> bool:
    """
    Send a daily summary email to the user.

    stats dict:
        applied_today: int
        flagged_today: int
        skipped_today: int
        total_all_time: int
        top_applications: list[{company, title, score}]

    Returns True on success, False if Resend not configured or send failed.
    """
    if not RESEND_API_KEY:
        logger.warning("[digest] RESEND_API_KEY not set — email not sent")
        return False

    applied = stats.get("applied_today", 0)
    flagged = stats.get("flagged_today", 0)
    top_jobs = stats.get("top_applications") or []

    if applied == 0 and flagged == 0:
        logger.info(f"[digest] No activity for {user_email} today — skipping email")
        return True

    # Build plain text body
    lines = [
        f"Your ApplyOS Daily Report — {datetime.now(timezone.utc).strftime('%B %d, %Y')}",
        "",
        f"✅ Applications sent today: {applied}",
        f"⚠️  Flagged for your review: {flagged}",
        f"⏭️  Skipped (low match): {stats.get('skipped_today', 0)}",
        "",
        "Top applications today:",
    ]
    for job in top_jobs[:5]:
        lines.append(f"  • {job.get('company', '?')} — {job.get('title', '?')} (Score: {job.get('score', 0)})")

    if flagged > 0:
        lines += [
            "",
            f"🔍 {flagged} job(s) need your review:",
            f"   {APP_URL}/flagged",
        ]

    lines += [
        "",
        "—",
        "ApplyOS · Autonomous job applications",
        f"Manage preferences: {APP_URL}/dashboard",
    ]

    body = "\n".join(lines)
    subject = f"ApplyOS: {applied} application{'s' if applied != 1 else ''} sent today"

    # Build HTML body
    html_lines = [
        "<html><body style='font-family:sans-serif;color:#1a1a2e;max-width:560px;margin:auto'>",
        "<h2 style='color:#6c63ff'>Your ApplyOS Daily Report</h2>",
        f"<p><b>Date:</b> {datetime.now(timezone.utc).strftime('%B %d, %Y')}</p>",
        "<table style='border-collapse:collapse;width:100%'>",
        f"<tr><td style='padding:8px 0'>✅ Applications sent today</td><td style='font-weight:bold'>{applied}</td></tr>",
        f"<tr><td style='padding:8px 0'>⚠️ Flagged for review</td><td style='font-weight:bold'>{flagged}</td></tr>",
        f"<tr><td style='padding:8px 0'>⏭️ Skipped (low match)</td><td style='font-weight:bold'>{stats.get('skipped_today', 0)}</td></tr>",
        "</table>",
    ]
    if top_jobs:
        html_lines.append("<h3>Top Applications</h3><ul>")
        for job in top_jobs[:5]:
            score = job.get('score', 0)
            color = "#22c55e" if score >= 70 else ("#f59e0b" if score >= 50 else "#ef4444")
            html_lines.append(
                f"<li style='margin-bottom:6px'><b>{job.get('company', '?')}</b> — {job.get('title', '?')} "
                f"<span style='background:{color}20;color:{color};padding:2px 8px;border-radius:99px;"
                f"font-family:monospace;font-size:12px'>{score}</span></li>"
            )
        html_lines.append("</ul>")
    if flagged > 0:
        html_lines.append(
            f"<p>🔍 <a href='{APP_URL}/flagged' style='color:#6c63ff'>"
            f"Review {flagged} flagged job{'s' if flagged != 1 else ''}</a></p>"
        )
    html_lines += [
        f"<hr><p style='color:#666;font-size:12px'>ApplyOS · "
        f"<a href='{APP_URL}/dashboard'>Manage preferences</a></p>",
        "</body></html>",
    ]
    html = "\n".join(html_lines)

    try:
        import resend
        resend.api_key = RESEND_API_KEY
        resend.Emails.send({
            "from":    FROM_EMAIL,
            "to":      user_email,
            "subject": subject,
            "text":    body,
            "html":    html,
        })
        logger.info(f"[digest] Sent to {user_email}: {applied} applied, {flagged} flagged")
        return True
    except ImportError:
        logger.error("[digest] 'resend' package not installed — run: pip install resend")
        return False
    except Exception as e:
        logger.error(f"[digest] Send failed for {user_email}: {e}")
        return False


def build_stats_for_user(user_id: str, jobs: list[dict]) -> dict:
    """
    Build the stats dict from a list of job records (from session state).
    Pass this to send_daily_digest().
    """
    from datetime import date
    today = date.today().isoformat()

    applied_today = [j for j in jobs if j.get("verdict") == "apply" and
                     (j.get("applied_at") or "").startswith(today)]
    flagged_today = [j for j in jobs if j.get("verdict") == "flag" and
                     (j.get("applied_at") or "").startswith(today)]
    skipped_today = [j for j in jobs if j.get("verdict") == "skip" and
                     (j.get("applied_at") or "").startswith(today)]

    top = sorted([j for j in jobs if j.get("verdict") == "apply"],
                 key=lambda x: x.get("score", 0), reverse=True)[:5]

    return {
        "applied_today":     len(applied_today),
        "flagged_today":     len(flagged_today),
        "skipped_today":     len(skipped_today),
        "total_all_time":    len([j for j in jobs if j.get("verdict") == "apply"]),
        "top_applications":  [{"company": j.get("company"), "title": j.get("title"), "score": j.get("score", 0)}
                               for j in top],
    }
