import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Navbar } from "@/components/sections/Navbar"
import { AlertTriangle, ExternalLink, Check, X, ArrowLeft, Loader2 } from "lucide-react"
import { ScorePill } from "@/components/ScorePill"
import { logEntry } from "@/utils/applicationLog"
import { getAuthHeaders } from "@/utils/firebase"
import type { JobListing } from "@/components/JobCard"

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:8000"

async function postCorrection(
  job: JobListing,
  decision: "approved" | "dismissed",
) {
  try {
    await fetch(`${API_BASE}/api/corrections`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
      body: JSON.stringify({
        job_url:          job.url,
        company:          job.company,
        title:            job.title,
        original_verdict: job.verdict,
        user_decision:    decision,
        score:            job.score,
      }),
    })
  } catch {
    // Non-fatal — correction logging is best-effort
  }
}

// Flagged jobs are sourced from the most recent session in localStorage
function loadFlaggedJobs(): JobListing[] {
  try {
    const raw = localStorage.getItem("applyos_last_run_jobs")
    if (!raw) return []
    const all: JobListing[] = JSON.parse(raw)
    return all.filter(j => j.verdict === "flag")
  } catch {
    return []
  }
}

function loadPlatform(): string {
  try {
    return localStorage.getItem("applyos_last_run_platform") || "unknown"
  } catch {
    return "unknown"
  }
}

export function FlaggedJobs() {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState<JobListing[]>(loadFlaggedJobs)
  const [platform] = useState(loadPlatform)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [approving, setApproving] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())
  useEffect(() => {
    // Re-read from localStorage when page becomes visible
    const refresh = () => setJobs(loadFlaggedJobs())
    window.addEventListener("focus", refresh)
    return () => window.removeEventListener("focus", refresh)
  }, [])

  const visibleJobs = jobs.filter(j => !dismissed.has(j.url))

  const handleApprove = async (job: JobListing) => {
    setApproving(job.url)
    try {
      // Open in new tab so user can manually apply
      window.open(job.url, "_blank", "noopener,noreferrer")
      // Log as applied
      logEntry({
        url: job.url,
        title: job.title,
        company: job.company,
        location: job.location,
        salary: job.salary,
        score: job.score,
        verdict: "apply",
        reason: job.reason,
        tags: job.tags || [],
        matching_skills: job.matching_skills || [],
        missing_skills: job.missing_skills || [],
        description: job.description,
        status: "applied",
        timestamp: new Date().toISOString(),
        platform,
      })
      // Log correction: user approved an agent-flagged job (data flywheel)
      await postCorrection(job, "approved")
      // Mark approved in job list
      setJobs(prev => prev.map(j => j.url === job.url ? { ...j, verdict: "apply" as const } : j))
    } finally {
      setApproving(null)
    }
  }

  const handleDismiss = (job: JobListing) => {
    setDismissed(prev => new Set([...prev, job.url]))
    logEntry({
      url: job.url,
      title: job.title,
      company: job.company,
      location: job.location,
      salary: job.salary,
      score: job.score,
      verdict: "skip",
      reason: "Dismissed from flagged queue",
      tags: job.tags || [],
      matching_skills: job.matching_skills || [],
      missing_skills: job.missing_skills || [],
      description: job.description,
      status: "saved",
      timestamp: new Date().toISOString(),
      platform,
    })
    // Log correction: user dismissed an agent-flagged job (data flywheel)
    postCorrection(job, "dismissed")
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <div className="max-w-3xl mx-auto px-6 pt-24 pb-16">

        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-1.5 font-mono text-xs text-inkMuted/60 hover:text-ink transition-colors mb-6"
          >
            <ArrowLeft size={12} />
            Back to Dashboard
          </button>

          <div className="flex items-start justify-between">
            <div>
              <div className="font-mono text-xs text-yellow-400 uppercase tracking-widest mb-2">
                // Review Queue
              </div>
              <h1 className="font-display font-900 text-3xl uppercase text-ink mb-1">
                Flagged Jobs
              </h1>
              <p className="font-body text-sm text-inkMuted/60">
                These jobs scored above the skip threshold but below auto-apply.
                Review and decide — approve opens the job in a new tab.
              </p>
            </div>
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl px-4 py-3 text-center">
              <p className="font-display font-700 text-2xl text-yellow-400">{visibleJobs.length}</p>
              <p className="font-mono text-[10px] text-yellow-400/60 uppercase tracking-wider mt-0.5">Pending</p>
            </div>
          </div>
        </div>

        {/* Empty state */}
        {visibleJobs.length === 0 && (
          <div className="text-center py-16 border border-dashed border-ink/10 rounded-xl">
            <AlertTriangle size={32} className="text-inkMuted/20 mx-auto mb-4" />
            <p className="font-display font-600 text-lg text-inkMuted/40 mb-2">Nothing to review</p>
            <p className="font-body text-sm text-inkMuted/30 mb-6">
              {jobs.length === 0
                ? "Run the agent from the Dashboard to find jobs."
                : "All flagged jobs have been reviewed."}
            </p>
            <button
              onClick={() => navigate("/dashboard")}
              className="font-mono text-xs text-accent border border-accent/30 rounded-lg px-4 py-2 hover:bg-accent/10 transition-colors"
            >
              Go to Dashboard
            </button>
          </div>
        )}

        {/* Job list */}
        <div className="space-y-3">
          {visibleJobs.map(job => (
            <div
              key={job.url}
              className={`bg-surface border rounded-xl transition-all ${
                job.verdict === "apply"
                  ? "border-green-500/30"
                  : "border-yellow-500/20 hover:border-yellow-500/35"
              }`}
            >
              {/* Main row */}
              <div className="p-4 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0">
                      <h3 className="font-display font-600 text-sm text-ink">{job.title}</h3>
                      <p className="font-mono text-xs text-inkMuted/60 mt-0.5">
                        {job.company}
                        {job.location && <> · {job.location}</>}
                        {job.salary && <> · <span className="text-green-400/70">{job.salary}</span></>}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {job.verdict === "apply" && (
                        <span className="font-mono text-[10px] text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded-full">
                          ✓ Approved
                        </span>
                      )}
                      <ScorePill score={job.score} verdict={job.verdict} showLabel={true} />
                    </div>
                  </div>

                  {/* Reason */}
                  {job.reason && (
                    <p className="font-body text-xs text-inkMuted/70 mt-2 leading-relaxed">{job.reason}</p>
                  )}

                  {/* Skills */}
                  {(job.matching_skills?.length > 0 || job.missing_skills?.length > 0) && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {job.matching_skills?.slice(0, 4).map(s => (
                        <span key={s} className="px-1.5 py-0.5 bg-green-500/10 text-green-400/80 text-[10px] font-mono rounded border border-green-500/15">
                          ✓ {s}
                        </span>
                      ))}
                      {job.missing_skills?.slice(0, 3).map(s => (
                        <span key={s} className="px-1.5 py-0.5 bg-red-500/10 text-red-400/60 text-[10px] font-mono rounded border border-red-500/15">
                          ✗ {s}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Action buttons */}
                {job.verdict !== "apply" && (
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <button
                      onClick={() => handleDismiss(job)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-400 text-xs font-mono border border-red-500/20 hover:bg-red-500/20 transition-colors"
                      title="Skip this job"
                    >
                      <X size={10} />
                      Skip
                    </button>
                    <button
                      onClick={() => handleApprove(job)}
                      disabled={approving === job.url}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-green-500/10 text-green-400 text-xs font-mono border border-green-500/20 hover:bg-green-500/20 transition-colors disabled:opacity-50"
                      title="Approve and open job"
                    >
                      {approving === job.url
                        ? <Loader2 size={10} className="animate-spin" />
                        : <Check size={10} />}
                      Approve
                    </button>
                    <button
                      onClick={() => setExpanded(prev => prev === job.url ? null : job.url)}
                      className="p-1.5 rounded-lg text-inkMuted/30 hover:text-inkMuted hover:bg-ink/5 transition-colors"
                    >
                      <ExternalLink size={11} />
                    </button>
                  </div>
                )}
              </div>

              {/* Expanded description */}
              {expanded === job.url && (
                <div className="border-t border-ink/8 p-4 space-y-3">
                  {job.description && (
                    <p className="text-sm text-inkMuted/80 leading-relaxed">{job.description}</p>
                  )}
                  {job.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {job.tags.map(t => (
                        <span key={t} className="px-2 py-0.5 bg-ink/8 text-inkMuted/60 text-[10px] font-mono rounded">{t}</span>
                      ))}
                    </div>
                  )}
                  {job.url && (
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-xs text-accent hover:underline"
                    >
                      <ExternalLink size={10} />
                      View full listing
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* All-approved state */}
        {visibleJobs.length > 0 && visibleJobs.every(j => j.verdict === "apply") && (
          <div className="mt-6 p-4 bg-green-500/5 border border-green-500/20 rounded-xl text-center">
            <p className="font-mono text-sm text-green-400">
              ✓ All flagged jobs reviewed
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
