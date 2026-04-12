import { useState, useEffect, useRef, useMemo, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { Navbar } from "@/components/sections/Navbar"
import { Button } from "@/components/ui/button"
import {
  Play, AlertCircle, RotateCcw, User, ChevronDown,
  Loader2, History, Sliders, AlertTriangle, Search,
  Clock, Pause,
} from "lucide-react"
import { logEntry } from "@/utils/applicationLog"
import { getAuthHeaders, getCurrentUid } from "@/utils/firebase"
import { useTier } from "@/utils/useTier"
import { StatsBar } from "@/components/StatsBar"
import { ActivityFeed, type ActivityEvent } from "@/components/ActivityFeed"
import { ControlsSidebar, type UserControls, DEFAULT_CONTROLS } from "@/components/ControlsSidebar"
import { JobCard, type JobListing } from "@/components/JobCard"
import { CoverLetterModal } from "@/components/CoverLetterModal"
import { TierBadge } from "@/components/TierBadge"

// ── Constants ──────────────────────────────────────────────────────────────

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:8000"

const PLATFORMS = [
  { value: "internshala", label: "Internshala (India — No Login)" },
  { value: "google",      label: "Google Search (India Jobs)" },
  { value: "ycombinator", label: "Y Combinator" },
  { value: "wellfound",   label: "Wellfound" },
  { value: "unstop",      label: "Unstop" },
  { value: "linkedin",    label: "LinkedIn" },
]

const NO_LOGIN_PLATFORMS = new Set(["internshala", "google"])

type FilterVerdict = "all" | "apply" | "flag" | "skip"

// ── Helpers ────────────────────────────────────────────────────────────────

interface UserProfile {
  fullName?: string
  email?: string
  phone?: string
  college?: string
  degree?: string
  graduationYear?: string
  cgpa?: string
  city?: string
  skills?: string[]
  certifications?: string[]
  experienceLevel?: string
  experienceDesc?: string
  targetRoles?: string[]
  jobTypes?: string[]
  locations?: string[]
  minStipend?: number
  platforms?: string[]
  fitThreshold?: number
  blacklisted?: string[]
  resumeSummary?: string
  projects?: { name: string; techStack: string; description: string; url: string }[]
}

interface ScheduleConfig {
  enabled: boolean
  time: string
  platform: string
  query: string
  last_run?: string
  last_run_jobs?: number
  next_run?: string
}

function loadProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem("applyos_profile")
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

function loadControls(): UserControls {
  try {
    const raw = localStorage.getItem("applyos_controls")
    return raw ? { ...DEFAULT_CONTROLS, ...JSON.parse(raw) } : DEFAULT_CONTROLS
  } catch { return DEFAULT_CONTROLS }
}

function saveControls(c: UserControls) {
  localStorage.setItem("applyos_controls", JSON.stringify(c))
}

function loadSavedJobUrls(): Set<string> {
  try {
    const raw = localStorage.getItem("applyos_saved_jobs")
    return raw ? new Set(JSON.parse(raw)) : new Set()
  } catch { return new Set() }
}

function persistSavedJobUrls(urls: Set<string>) {
  localStorage.setItem("applyos_saved_jobs", JSON.stringify([...urls]))
}

function getStableUserId(): string {
  return getCurrentUid()
}

function loadAllTimeStats() {
  try {
    const raw = localStorage.getItem("applyos_application_log")
    if (!raw) return { appliedTotal: 0, successRate: undefined }
    const entries: { status: string; verdict: string }[] = JSON.parse(raw)
    const applied = entries.filter(e => e.status === "applied").length
    return { appliedTotal: applied, successRate: applied > 0 ? 100 : undefined }
  } catch { return { appliedTotal: 0, successRate: undefined } }
}

// ── Component ──────────────────────────────────────────────────────────────

export function Dashboard() {
  const navigate = useNavigate()
  const userId = useMemo(getStableUserId, [])
  const [profile] = useState<UserProfile | null>(() => loadProfile())
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const profileReady = !!(profile?.targetRoles?.length && profile?.skills?.length)

  // Tier enforcement
  const { tier } = useTier()

  // Extension detection
  const [extensionInstalled, setExtensionInstalled] = useState<boolean | null>(null)
  const [extPopupDismissed, setExtPopupDismissed] = useState(
    () => !!localStorage.getItem("applyos_ext_popup_dismissed")
  )

  useEffect(() => {
    const timeout = setTimeout(() => {
      // If no ACK received within 1.5s, extension is not installed
      setExtensionInstalled(prev => prev === null ? false : prev)
    }, 1500)

    const handleMessage = (e: MessageEvent) => {
      if (e.data?.type === "SYNC_PROFILE_ACK") {
        setExtensionInstalled(true)
        clearTimeout(timeout)
      }
    }
    window.addEventListener("message", handleMessage)

    // Probe — extension will ACK if installed
    window.postMessage({ type: "SYNC_PROFILE", profile: { name: "_probe_", email: "probe@applyos.com" } }, "*")

    return () => {
      window.removeEventListener("message", handleMessage)
      clearTimeout(timeout)
    }
  }, [])

  // Sync profile to extension whenever it updates, so organic browsing works
  useEffect(() => {
    if (profile) {
      window.postMessage({
        type: "SYNC_PROFILE",
        profile: {
          name: profile.fullName || "",
          email: profile.email || "",
          phone: profile.phone || "",
          resume_url: profile.resumeSummary || "",
        }
      }, "*");
    }
  }, [profile]);

  // Search state
  const [searchQuery, setSearchQuery] = useState(() => profile?.targetRoles?.[0] || "AI engineer intern")
  const [platform, setPlatform]       = useState(() => {
    const first = profile?.platforms?.[0]?.toLowerCase()
    return first && PLATFORMS.find(p => p.value === first) ? first : "internshala"
  })

  // Run state
  const [isRunning, setIsRunning]       = useState(false)
  const [runComplete, setRunComplete]   = useState(false)
  const [error, setError]               = useState<string | null>(null)
  const [status, setStatus]             = useState("")
  const [streamingUrl, setStreamingUrl] = useState("")
  const [elapsed, setElapsed]           = useState(0)

  // Run data
  const [jobs, setJobs]                         = useState<JobListing[]>([])
  const [activityLog, setActivityLog]           = useState<ActivityEvent[]>([])
  const [runStats, setRunStats]                 = useState({ sent: 0, flagged: 0, skipped: 0, found: 0 })
  const [lastRunAt, setLastRunAt]               = useState<string>("")

  // UI state
  const [filter, setFilter]             = useState<FilterVerdict>("all")
  const [expandedJob, setExpandedJob]   = useState<string | null>(null)
  const [savedJobs, setSavedJobs]       = useState<Set<string>>(loadSavedJobUrls)
  const [showControls, setShowControls] = useState(false)
  const [controls, setControls]         = useState<UserControls>(loadControls)

  // Cover letter modal state
  const [clModalJob, setClModalJob]   = useState<JobListing | null>(null)
  const [clModalOpen, setClModalOpen] = useState(false)
  const [clSaving, setClSaving]       = useState(false)

  // Track current run_id for cover letter PATCH
  const [runId, setRunId] = useState("")

  // AI generation state
  const [coverLetters, setCoverLetters]       = useState<Record<string, string>>({})
  const [generatingCL, setGeneratingCL]       = useState<string | null>(null)
  const [outreachMsgs, setOutreachMsgs]       = useState<Record<string, { short: string; full: string }>>({})
  const [generatingOutreach, setGeneratingOutreach] = useState<string | null>(null)
  const [tailorSuggestions, setTailorSuggestions]   = useState<Record<string, Record<string, unknown>>>({})
  const [generatingTailor, setGeneratingTailor]     = useState<string | null>(null)

  // Schedule
  const [scheduleOpen, setScheduleOpen]   = useState(false)
  const [schedule, setSchedule]           = useState<ScheduleConfig>({ enabled: false, time: "09:00", platform: "ycombinator", query: "" })
  const [scheduleSaving, setScheduleSaving] = useState(false)
  const [scheduleError, setScheduleError]   = useState<string | null>(null)
  const [scheduledResult, setScheduledResult] = useState<{ run_at: string | null; platform: string; query: string; jobs: JobListing[] } | null>(null)
  const [showScheduledResults, setShowScheduledResults] = useState(false)

  // All-time stats
  const allTimeStats = useMemo(loadAllTimeStats, [jobs])

  // Tier-derived limits (computed after allTimeStats)
  const allowedPlatformCount = tier.platforms  // free=1, pro=3, power=5
  const monthlyAppsLeft = tier.monthly_apps === 9999
    ? Infinity
    : Math.max(0, tier.monthly_apps - allTimeStats.appliedTotal)
  const tierBlocksRun = monthlyAppsLeft === 0

  // Load schedule on mount
  useEffect(() => {
    fetch(`${API_BASE}/api/schedule`).then(r => r.ok ? r.json() : null).then(d => { if (d) setSchedule(d) }).catch(() => {})
    fetch(`${API_BASE}/api/scheduled-results`).then(r => r.ok ? r.json() : null).then(d => { if (d?.run_at) setScheduledResult(d) }).catch(() => {})
  }, [])

  // Timer
  useEffect(() => {
    let t: ReturnType<typeof setInterval>
    if (isRunning && !runComplete) t = setInterval(() => setElapsed(p => p + 1), 1000)
    else if (!isRunning) setElapsed(0)
    return () => { if (t) clearInterval(t) }
  }, [isRunning, runComplete])

  // Cleanup polling on unmount
  useEffect(() => () => { if (pollingRef.current) clearInterval(pollingRef.current) }, [])

  const stopPolling = useCallback(() => {
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null }
  }, [])

  // ── Poll run status ──────────────────────────────────────────────────────

  const pollAgentStatus = useCallback((runId: string) => {
    let attempts = 0
    const maxAttempts = 150 // 12.5 min at 5s

    pollingRef.current = setInterval(async () => {
      attempts++
      try {
        const res = await fetch(`${API_BASE}/api/run-status/${runId}`, {
          headers: await getAuthHeaders(),
        })
        const data = await res.json()

        if (data.streamingUrl || data.streaming_url)
          setStreamingUrl(data.streamingUrl || data.streaming_url)

        if (data.status) setStatus(data.status)

        if (data.activityLog?.length) setActivityLog(data.activityLog)

        // Update live counters
        if (data.jobsFound !== undefined)
          setRunStats({ sent: data.applicationsSent || 0, flagged: data.applicationsFlagged || 0, skipped: data.applicationsSkipped || 0, found: data.jobsFound || 0 })

        if (data.status === "not_found") {
          setError("Run session expired — the server was restarted mid-run. Please try again.")
          setIsRunning(false)
          stopPolling()
          return
        }

        const done = data.status === "completed" || data.status === "failed" ||
          data.status?.includes("limit") || data.status?.includes("paused")

        if (data.jobs?.length > 0) {
          setJobs(data.jobs)
          // Persist flagged jobs for the FlaggedJobs page
          localStorage.setItem("applyos_last_run_jobs", JSON.stringify(data.jobs))
          localStorage.setItem("applyos_last_run_platform", platform)
          setLastRunAt(data.completedAt || new Date().toISOString())
          setRunComplete(true)
          setIsRunning(false)
          stopPolling()
        } else if (data.error) {
          setError(data.error)
          setIsRunning(false)
          stopPolling()
        } else if (done && !data.jobs?.length) {
          setError("No jobs found — try a different query or platform.")
          setIsRunning(false)
          stopPolling()
        } else if (attempts >= maxAttempts) {
          setError("Agent session timed out. Please try again.")
          setIsRunning(false)
          stopPolling()
        }
      } catch (e) {
        console.error("Polling error:", e)
      }
    }, 5000)
  }, [platform, stopPolling])

  // ── Run agent ─────────────────────────────────────────────────────────────

  const handleRunAgent = async () => {
    if (!searchQuery.trim()) return

    setIsRunning(true)
    setError(null)
    setStreamingUrl("")
    setJobs([])
    setRunComplete(false)
    setElapsed(0)
    setFilter("all")
    setExpandedJob(null)
    setActivityLog([])
    setRunStats({ sent: 0, flagged: 0, skipped: 0, found: 0 })
    setStatus("Launching agent...")

    try {
      const body: Record<string, unknown> = {
        platform,
        search_query: searchQuery.trim(),
        mode: "search",
        user_id: userId,
        controls,
      }
      if (profile) body.profile = profile

      const res = await fetch(`${API_BASE}/api/run-agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || "Failed to start agent")
      }

      const data = await res.json()
      setRunId(data.runId || "")
      setStatus("Agent initialized — scanning for jobs...")
      pollAgentStatus(data.runId)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err))
      setIsRunning(false)
    }
  }

  const handleReset = () => {
    stopPolling()
    setIsRunning(false)
    setStreamingUrl("")
    setError(null)
    setStatus("")
    setJobs([])
    setRunComplete(false)
    setFilter("all")
    setExpandedJob(null)
    setActivityLog([])
    setRunStats({ sent: 0, flagged: 0, skipped: 0, found: 0 })
  }

  // ── Controls ──────────────────────────────────────────────────────────────

  const handleSaveControls = (updated: UserControls) => {
    setControls(updated)
    saveControls(updated)
  }

  // ── Save jobs ─────────────────────────────────────────────────────────────

  const toggleSave = (job: JobListing) => {
    setSavedJobs(prev => {
      const next = new Set(prev)
      if (next.has(job.url)) {
        next.delete(job.url)
      } else {
        next.add(job.url)
        logEntry({ url: job.url, title: job.title, company: job.company, location: job.location, salary: job.salary, score: job.score, verdict: job.verdict as "apply" | "flag" | "skip", reason: job.reason, tags: job.tags || [], matching_skills: job.matching_skills || [], missing_skills: job.missing_skills || [], description: job.description, status: "saved", timestamp: new Date().toISOString(), platform })
      }
      persistSavedJobUrls(next)
      return next
    })
  }

  const handleApply = (job: JobListing) => {
    let handled = false;

    // Acknowledge listener to ensure the extension actually caught the message
    const ackListener = (event: MessageEvent) => {
      if (event.data?.type === "APPLY_JOB_ACK") {
        handled = true;
        window.removeEventListener("message", ackListener);
      }
    };
    window.addEventListener("message", ackListener);

    // Dispatch message to the injected content-web.js extension proxy
    window.postMessage({
      type: "APPLY_JOB",
      job_url: job.url,
      profile: {
        name: profile?.fullName || "",
        email: profile?.email || "",
        phone: profile?.phone || "",
      } // Minimal required data for privacy
    }, "*");

    // Fallback: If the extension isn't installed or hasn't reloaded properly
    setTimeout(() => {
      if (!handled) {
        console.warn("[ApplyOS] Extension not detected or failed to intercept the request. Falling back to native browser open.");
        window.open(job.url, "_blank", "noopener,noreferrer");
      }
    }, 500);

    logEntry({ url: job.url, title: job.title, company: job.company, location: job.location, salary: job.salary, score: job.score, verdict: job.verdict as "apply" | "flag" | "skip", reason: job.reason, tags: job.tags || [], matching_skills: job.matching_skills || [], missing_skills: job.missing_skills || [], description: job.description, status: "applied", timestamp: new Date().toISOString(), platform })
  }

  // ── AI generation ─────────────────────────────────────────────────────────

  const handleGenerateCL = async (job: JobListing) => {
    if (!profile) { navigate("/profile/setup"); return }
    const key = job.url || job.title
    setGeneratingCL(key)
    try {
      const res = await fetch(`${API_BASE}/api/generate-cover-letter`, { method: "POST", headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) }, body: JSON.stringify({ job, profile }) })
      if (!res.ok) throw new Error((await res.json()).detail || "Failed")
      const data = await res.json()
      setCoverLetters(p => ({ ...p, [key]: data.letter }))
    } catch (e) { console.error(e); setError("Cover letter generation failed — check your profile and try again.") }
    finally { setGeneratingCL(null) }
  }

  const handleGenerateOutreach = async (job: JobListing) => {
    if (!profile) { navigate("/profile/setup"); return }
    const key = job.url || job.title
    setGeneratingOutreach(key)
    try {
      const res = await fetch(`${API_BASE}/api/recruiter-outreach`, { method: "POST", headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) }, body: JSON.stringify({ job, profile }) })
      if (!res.ok) throw new Error((await res.json()).detail || "Failed")
      const data = await res.json()
      setOutreachMsgs(p => ({ ...p, [key]: data.outreach }))
    } catch (e) { console.error(e); setError("Outreach generation failed — check your profile and try again.") }
    finally { setGeneratingOutreach(null) }
  }

  const handleGenerateTailor = async (job: JobListing) => {
    if (!profile) { navigate("/profile/setup"); return }
    const key = job.url || job.title
    setGeneratingTailor(key)
    try {
      const res = await fetch(`${API_BASE}/api/tailor-resume`, { method: "POST", headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) }, body: JSON.stringify({ job, profile }) })
      if (!res.ok) throw new Error((await res.json()).detail || "Failed")
      const data = await res.json()
      setTailorSuggestions(p => ({ ...p, [key]: data.suggestions }))
    } catch (e) { console.error(e); setError("Resume tailoring failed — check your profile and try again.") }
    finally { setGeneratingTailor(null) }
  }

  // ── Cover letter modal ────────────────────────────────────────────────────

  const handleEditCL = (job: JobListing) => {
    setClModalJob(job)
    setClModalOpen(true)
  }

  const handleSaveCL = async (text: string) => {
    if (!clModalJob) return
    const key = clModalJob.url || clModalJob.title
    setClSaving(true)
    // Update local state immediately
    setCoverLetters(p => ({ ...p, [key]: text }))
    // Persist to backend session (best-effort)
    try {
      await fetch(`${API_BASE}/api/runs/${runId}/cover-letter`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        body: JSON.stringify({ job_url: clModalJob.url, cover_letter: text }),
      })
    } catch {
      // Non-fatal — local state is already updated
    } finally {
      setClSaving(false)
    }
  }

  // ── Schedule ──────────────────────────────────────────────────────────────

  const handleSaveSchedule = async () => {
    setScheduleSaving(true)
    setScheduleError(null)
    try {
      const body = { ...schedule, query: schedule.query || searchQuery, profile: profile || undefined }
      const res = await fetch(`${API_BASE}/api/schedule`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      if (!res.ok) throw new Error((await res.json()).detail || "Failed")
      setSchedule(await res.json())
    } catch (e) {
      setScheduleError(e instanceof Error ? e.message : "Schedule save failed — is backend running?")
    } finally {
      setScheduleSaving(false)
    }
  }

  // ── Derived ───────────────────────────────────────────────────────────────

  const filteredJobs = filter === "all" ? jobs : jobs.filter(j => j.verdict === filter)
  const counts = {
    all:   jobs.length,
    apply: jobs.filter(j => j.verdict === "apply").length,
    flag:  jobs.filter(j => j.verdict === "flag").length,
    skip:  jobs.filter(j => j.verdict === "skip").length,
  }

  const flaggedCount = counts.flag

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen" style={{ background: "#050505" }}>
      <Navbar />

      {/* Extension popup card — bottom-right, dismissible */}
      {extensionInstalled === false && !extPopupDismissed && (
        <div className="fixed bottom-6 right-6 z-50 w-72 rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
          style={{ background: "rgba(18,18,18,0.95)", backdropFilter: "blur(16px)" }}>
          <div className="p-4">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <span className="text-xl">🧩</span>
                <span className="text-white font-semibold text-sm">Chrome Extension</span>
              </div>
              <button
                onClick={() => {
                  setExtPopupDismissed(true)
                  localStorage.setItem("applyos_ext_popup_dismissed", "1")
                }}
                className="text-white/40 hover:text-white/80 transition-colors text-lg leading-none mt-0.5"
              >
                ×
              </button>
            </div>
            <p className="text-white/60 text-xs leading-relaxed">
              Coming soon — the extension will open job pages automatically for manual apply. Agent is running in the meantime.
            </p>
          </div>
          <div className="h-0.5 w-full" style={{ background: "linear-gradient(90deg, #FF5A1F, #ff8a5c)" }} />
        </div>
      )}

      {/* Background ambient glow */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full pointer-events-none blur-[140px] z-0"
        style={{ background: "rgba(255,90,31,0.06)" }} />

      {/* Controls sidebar overlay */}
      {showControls && (
        <>
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40" onClick={() => setShowControls(false)} />
          <ControlsSidebar
            controls={controls}
            onSave={handleSaveControls}
            onClose={() => setShowControls(false)}
            apiBase={API_BASE}
            userId={userId}
          />
        </>
      )}

      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-20 sm:pt-24 pb-16">

        {/* ── Header ── */}
        <div className="mb-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 mb-3">
                <span className="relative flex h-2 w-2 flex-shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF5A1F] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF5A1F]" />
                </span>
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-white/60">Live Orchestration</span>
              </div>
              <h1 className="font-display font-900 text-2xl sm:text-4xl uppercase text-white mb-1">
                Agent{" "}
                <span className="bg-gradient-to-r from-[#FF5A1F] to-[#ffcd75] bg-clip-text text-transparent">
                  Dashboard
                </span>
              </h1>
              <p className="font-body text-xs sm:text-sm text-white/40 truncate">
                {profile?.fullName
                  ? `${profile.fullName} · ${profile.skills?.slice(0, 3).join(", ") || "complete your profile"}`
                  : "Monitor your agent in real-time."}
              </p>
              <div className="mt-2">
                <TierBadge
                  userId={userId}
                  appsUsedThisMonth={allTimeStats.appliedTotal + runStats.sent}
                  onUpgradeClick={() => window.open("/upgrade", "_blank")}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 justify-end shrink-0">
              <button
                onClick={() => navigate("/applications")}
                className="flex items-center gap-1.5 font-mono text-xs text-white/40 rounded-lg px-3 py-2 hover:text-white/70 transition-colors"
                style={{ border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)" }}
              >
                <History size={12} />
                <span className="hidden sm:inline">History</span>
              </button>
              {flaggedCount > 0 && (
                <button
                  onClick={() => navigate("/flagged")}
                  className="flex items-center gap-1.5 font-mono text-xs text-amber-400 rounded-lg px-3 py-2 hover:bg-amber-500/10 transition-colors"
                  style={{ border: "1px solid rgba(245,158,11,0.25)" }}
                >
                  <AlertTriangle size={12} />
                  {flaggedCount} Flagged
                </button>
              )}
              <button
                onClick={() => setShowControls(true)}
                className="flex items-center gap-1.5 font-mono text-xs rounded-lg px-3 py-2 transition-colors"
                style={controls.paused
                  ? { border: "1px solid rgba(245,158,11,0.3)", background: "rgba(245,158,11,0.08)", color: "#fbbf24" }
                  : { border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.4)" }}
              >
                {controls.paused ? <Pause size={12} /> : <Sliders size={12} />}
                {controls.paused ? "PAUSED" : "Controls"}
              </button>
              {!profile && (
                <button
                  onClick={() => navigate("/profile/setup")}
                  className="flex items-center gap-2 font-mono text-xs text-[#FF5A1F] rounded-lg px-3 py-2 hover:bg-[#FF5A1F]/10 transition-colors"
                  style={{ border: "1px solid rgba(255,90,31,0.3)" }}
                >
                  <User size={12} />
                  <span className="hidden sm:inline">Set Up Profile</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── Stats bar ── */}
        {(runComplete || allTimeStats.appliedTotal > 0) && (
          <StatsBar
            appliedTotal={allTimeStats.appliedTotal + runStats.sent}
            appliedToday={runStats.sent}
            flaggedCount={flaggedCount}
            dailyLimit={controls.daily_limit}
            lastRunAt={lastRunAt || undefined}
            successRate={allTimeStats.successRate}
          />
        )}

        {/* ── Paused banner ── */}
        {controls.paused && (
          <div className="mb-4 flex items-center justify-between p-4 rounded-xl"
            style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.2)" }}>
            <div className="flex items-center gap-3">
              <Pause size={14} className="text-amber-400 flex-shrink-0" />
              <span className="font-mono text-xs text-amber-400">
                Agent is PAUSED — no new applications will be submitted.
              </span>
            </div>
            <button
              onClick={async () => {
                const c = { ...controls, paused: false }
                handleSaveControls(c)
                try {
                  await fetch(`${API_BASE}/api/profile/controls`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
                    body: JSON.stringify(c),
                  })
                } catch { /* best-effort */ }
              }}
              className="font-mono text-xs text-amber-400 rounded-lg px-3 py-1.5 hover:bg-amber-500/10 transition-colors"
              style={{ border: "1px solid rgba(245,158,11,0.3)" }}
            >
              Resume
            </button>
          </div>
        )}

        {/* ── Profile incomplete banner ── */}
        {!profileReady && !isRunning && !runComplete && (
          <div className="mb-4 flex items-center justify-between p-4 rounded-xl"
            style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.2)" }}>
            <div className="flex items-center gap-3">
              <AlertCircle size={14} className="text-amber-400 flex-shrink-0" />
              <span className="font-mono text-xs text-white/50">
                {!profile
                  ? "No profile found. Add skills and target roles for AI scoring."
                  : "Profile incomplete — add Target Roles and Skills for accurate scoring."}
              </span>
            </div>
            <button
              onClick={() => navigate("/profile/setup")}
              className="flex-shrink-0 font-mono text-xs uppercase tracking-widest text-amber-400 rounded-lg px-3 py-1.5 hover:bg-amber-500/10 transition-colors"
              style={{ border: "1px solid rgba(245,158,11,0.3)" }}
            >
              Complete Profile →
            </button>
          </div>
        )}

        {/* ── Scheduled run results ── */}
        {scheduledResult?.run_at && !isRunning && !runComplete && (
          <div className="mb-4 border border-accent/20 rounded-xl overflow-hidden">
            <button
              onClick={() => setShowScheduledResults(o => !o)}
              className="w-full flex items-center justify-between p-4 bg-accent/5 hover:bg-accent/8 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Clock size={13} className="text-accent" />
                <span className="font-mono text-xs text-accent uppercase tracking-widest">Last Scheduled Run</span>
                <span className="font-mono text-xs text-inkMuted/60">
                  {new Date(scheduledResult.run_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                  {" · "}{scheduledResult.jobs.length} jobs
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={e => { e.stopPropagation(); setJobs(scheduledResult.jobs); setRunComplete(true); setShowScheduledResults(false) }}
                  className="font-mono text-xs uppercase tracking-widest text-accent border border-accent/30 rounded-lg px-3 py-1 hover:bg-accent/10 transition-colors"
                >
                  Load →
                </button>
                <ChevronDown size={13} className={`text-inkMuted/50 transition-transform ${showScheduledResults ? "rotate-180" : ""}`} />
              </div>
            </button>
          </div>
        )}

        {/* ── Search config (idle state) ── */}
        {!isRunning && !runComplete && (
          <div className="rounded-2xl p-6 mb-6"
            style={{ background: "rgba(255,255,255,0.03)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.07)", boxShadow: "0 0 40px rgba(255,90,31,0.04)" }}>
            <div className="font-mono text-[10px] uppercase tracking-widest text-white/40 mb-4">
              Search Parameters
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="font-mono text-[10px] uppercase tracking-widest text-white/35 block mb-2">
                  Search Query
                </label>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleRunAgent()}
                  className="w-full rounded-lg px-4 h-11 font-mono text-sm text-white/80 focus:outline-none placeholder:text-white/20 transition-colors"
                  style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                  placeholder="e.g. Frontend Engineer Intern"
                />
              </div>
              <div>
                <label className="font-mono text-[10px] uppercase tracking-widest text-white/35 block mb-2">
                  Platform
                </label>
                <div className="relative">
                  <select
                    value={platform}
                    onChange={e => setPlatform(e.target.value)}
                    className="w-full rounded-lg px-4 h-11 font-mono text-sm text-white/80 focus:outline-none appearance-none cursor-pointer pr-8 transition-colors"
                    style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                  >
                    {PLATFORMS.map((p, i) => (
                      <option key={p.value} value={p.value} disabled={i >= allowedPlatformCount}>
                        {i >= allowedPlatformCount ? `🔒 ${p.label}` : p.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-inkMuted/70 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Target role quick-select */}
            {profile?.targetRoles?.length ? (
              <div className="mb-4 flex flex-wrap gap-2">
                {profile.targetRoles.map(r => (
                  <button
                    key={r}
                    onClick={() => setSearchQuery(r)}
                    className={`font-mono text-xs px-2.5 py-1 rounded-full border uppercase tracking-wide transition-colors ${
                      searchQuery === r
                        ? "border-accent text-accent bg-accent/10"
                        : "border-ink/15 text-inkMuted/70 hover:border-accent/40 hover:text-accent/60"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Controls quick-summary */}
            <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3 text-[10px] font-mono text-white/30">
              <span>Threshold: <span className="text-[#FF5A1F]">{controls.confidence_threshold}</span></span>
              <span>·</span>
              <span>Daily limit: <span className="text-[#FF5A1F]">{controls.daily_limit}</span></span>
              <span>·</span>
              <span>Auto-apply: <span className={controls.auto_apply ? "text-emerald-400" : "text-white/20"}>{controls.auto_apply ? "on" : "off"}</span></span>
              <button
                onClick={() => setShowControls(true)}
                className="text-[#FF5A1F]/60 hover:text-[#FF5A1F] transition-colors underline underline-offset-2"
              >
                edit
              </button>
            </div>

            {tierBlocksRun ? (
              <button
                onClick={() => navigate("/upgrade")}
                className="w-full h-12 rounded-xl font-mono text-sm font-bold text-white transition-all flex items-center justify-center gap-2"
                style={{ background: "linear-gradient(135deg, #f0c44a, #ff8a5c)", boxShadow: "0 0 28px rgba(240,196,74,0.3)" }}
              >
                🔒 Monthly limit reached — Upgrade to continue
              </button>
            ) : (
              <button
                onClick={handleRunAgent}
                disabled={!searchQuery.trim() || controls.paused}
                className="w-full h-12 rounded-xl font-mono text-sm font-bold text-white transition-all disabled:opacity-40 flex items-center justify-center gap-2"
                style={{
                  background: "linear-gradient(135deg, #FF5A1F, #ff8a5c)",
                  boxShadow: "0 0 28px rgba(255,90,31,0.3)",
                }}
              >
                {NO_LOGIN_PLATFORMS.has(platform)
                  ? <Search size={16} />
                  : <Play size={16} />}
                {controls.paused
                  ? "AGENT PAUSED"
                  : platform === "internshala" ? "SEARCH INTERNSHALA"
                  : platform === "google"      ? "SEARCH GOOGLE JOBS"
                  : "DEPLOY AGENT"}
              </button>
            )}

            {NO_LOGIN_PLATFORMS.has(platform) && (
              <p className="font-mono text-[11px] text-white/30 text-center mt-2">
                {platform === "internshala"
                  ? "Searches Internshala directly — no login needed."
                  : "Searches Google for Indian job listings — no login required."}
              </p>
            )}

            {/* Schedule */}
            <div className="mt-4 pt-4" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <button
                onClick={() => setScheduleOpen(o => !o)}
                className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-white/30 hover:text-white/60 transition-colors w-full"
              >
                <Clock size={11} />
                Schedule Daily Runs
                <ChevronDown size={11} className={`ml-auto transition-transform ${scheduleOpen ? "rotate-180" : ""}`} />
              </button>

              {scheduleOpen && (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <button
                      role="switch"
                      aria-checked={schedule.enabled}
                      onClick={() => setSchedule(s => ({ ...s, enabled: !s.enabled }))}
                      style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", width: "40px", height: "22px", borderRadius: "999px", padding: "2px", border: "none", cursor: "pointer", backgroundColor: schedule.enabled ? "#E87040" : "rgba(0,0,0,0.15)", transition: "background-color 0.25s ease" }}
                    >
                      <span style={{ display: "block", width: "18px", height: "18px", borderRadius: "50%", backgroundColor: "#ffffff", boxShadow: "0 1px 3px rgba(0,0,0,0.25)", transition: "transform 0.25s ease", transform: schedule.enabled ? "translateX(18px)" : "translateX(0px)" }} />
                    </button>
                    <span className="font-mono text-xs text-inkMuted">Auto-run daily</span>
                  </div>

                  {schedule.enabled && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="font-mono text-[10px] text-white/35 uppercase tracking-widest block mb-1">Time</label>
                          <input type="time" value={schedule.time} onChange={e => setSchedule(s => ({ ...s, time: e.target.value }))} className="w-full rounded-lg px-3 h-9 font-mono text-xs text-white/80 focus:outline-none transition-colors" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }} />
                        </div>
                        <div>
                          <label className="font-mono text-[10px] text-white/35 uppercase tracking-widest block mb-1">Platform</label>
                          <select value={schedule.platform} onChange={e => setSchedule(s => ({ ...s, platform: e.target.value }))} className="w-full rounded-lg px-3 h-9 font-mono text-xs text-white/80 focus:outline-none appearance-none cursor-pointer transition-colors" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                            {PLATFORMS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="font-mono text-[10px] text-white/35 uppercase tracking-widest block mb-1">Search Query</label>
                        <input type="text" value={schedule.query} onChange={e => setSchedule(s => ({ ...s, query: e.target.value }))} placeholder={searchQuery || "e.g. AI intern"} className="w-full rounded-lg px-3 h-9 font-mono text-xs text-white/80 focus:outline-none placeholder:text-white/20 transition-colors" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }} />
                      </div>
                    </>
                  )}

                  {scheduleError && <p className="font-mono text-xs text-red-400 flex items-center gap-1"><AlertCircle size={10} /> {scheduleError}</p>}
                  {schedule.last_run && <p className="font-mono text-xs text-inkMuted/50">Last run: {new Date(schedule.last_run).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}{schedule.last_run_jobs !== undefined ? ` — ${schedule.last_run_jobs} jobs` : ""}</p>}
                  {schedule.next_run && schedule.enabled && <p className="font-mono text-xs text-accent/70">Next run: {new Date(schedule.next_run).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>}

                  <Button size="sm" onClick={handleSaveSchedule} disabled={scheduleSaving} className="h-8 text-xs font-mono uppercase w-full" style={{ background: "linear-gradient(135deg, #FF5A1F, #ff8a5c)", color: "#fff" }}>
                    {scheduleSaving ? <><Loader2 size={11} className="mr-1.5 animate-spin" /> Saving...</> : "Save Schedule"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Running state ── */}
        {isRunning && (
          <div className="mb-6 rounded-2xl overflow-hidden"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,90,31,0.2)", boxShadow: "0 0 40px rgba(255,90,31,0.06)" }}>
            <div className="flex items-center justify-between p-4"
              style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", background: "rgba(255,90,31,0.04)" }}>
              <div className="flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                <span className="font-mono text-xs text-accent uppercase tracking-widest">Agent Running</span>
                <span className="font-mono text-xs text-inkMuted/50">{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</span>
              </div>
              <button onClick={handleReset} className="font-mono text-xs text-inkMuted/50 hover:text-red-400 transition-colors flex items-center gap-1">
                <RotateCcw size={10} /> Cancel
              </button>
            </div>

            {/* Live browser stream */}
            {streamingUrl && (
              <div className="relative border-b border-white/5">
                <div className="aspect-video bg-black/60">
                  <iframe
                    src={streamingUrl}
                    className="w-full h-full"
                    title="Agent Live Stream"
                    sandbox="allow-scripts allow-same-origin allow-popups"
                  />
                </div>
                {/* Watch in new tab */}
                <a
                  href={streamingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute top-2 right-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-lg backdrop-blur-sm transition-colors hover:opacity-100 opacity-60"
                  style={{ background: "rgba(0,0,0,0.6)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff" }}
                >
                  ↗ Watch Live
                </a>
              </div>
            )}

            {!streamingUrl && (
              <div className="p-8 flex flex-col items-center gap-4">
                <div className="relative">
                  <Loader2 size={24} className="animate-spin text-[#FF5A1F]" />
                </div>
                <div className="text-center">
                  <p className="font-mono text-xs text-white/60 mb-1">{status || "Launching browser agent…"}</p>
                  <p className="font-mono text-[10px] text-white/25">
                    TinyFish is opening a real browser — live stream appears in ~10s
                  </p>
                </div>
                {/* Progress steps */}
                <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-mono text-white/25">
                  <span className={elapsed > 0 ? "text-[#FF5A1F]" : ""}>① Launch</span>
                  <span>→</span>
                  <span className={elapsed > 15 ? "text-[#FF5A1F]" : ""}>② Navigate</span>
                  <span>→</span>
                  <span className={elapsed > 40 ? "text-[#FF5A1F]" : ""}>③ Extract</span>
                  <span>→</span>
                  <span className={elapsed > 90 ? "text-[#FF5A1F]" : ""}>④ Score</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Activity feed (shown during run AND after completion) ── */}
        {(isRunning || (runComplete && activityLog.length > 0)) && (
          <ActivityFeed
            events={activityLog}
            status={status}
            isRunning={isRunning}
            jobsFound={runStats.found}
            appsSent={runStats.sent}
            appsFlagged={runStats.flagged}
            appsSkipped={runStats.skipped}
          />
        )}

        {/* ── Error ── */}
        {error && (
          <div className="mb-6 flex items-start gap-3 p-4 rounded-xl"
            style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.2)" }}>
            <AlertCircle size={14} className="text-red-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-mono text-xs text-red-400">{error}</p>
            </div>
            <button onClick={handleReset} className="font-mono text-xs text-inkMuted/50 hover:text-ink transition-colors flex items-center gap-1">
              <RotateCcw size={10} /> Reset
            </button>
          </div>
        )}

        {/* ── Results ── */}
        {runComplete && jobs.length > 0 && (
          <div>
            {/* Filter tabs + reset */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex gap-2">
                {(["all", "apply", "flag", "skip"] as FilterVerdict[]).map(v => (
                  <button
                    key={v}
                    onClick={() => setFilter(v)}
                    className={`font-mono text-xs uppercase tracking-widest px-3 py-1.5 rounded-lg transition-all ${
                      filter === v
                        ? v === "apply" ? "text-emerald-400"
                          : v === "flag" ? "text-amber-400"
                          : v === "skip" ? "text-rose-400"
                          : "text-[#FF5A1F]"
                        : "text-white/30 hover:text-white/60"
                    }`}
                    style={filter === v ? {
                      background: v === "apply" ? "rgba(52,211,153,0.08)" : v === "flag" ? "rgba(245,158,11,0.08)" : v === "skip" ? "rgba(239,68,68,0.08)" : "rgba(255,90,31,0.08)",
                      border: v === "apply" ? "1px solid rgba(52,211,153,0.25)" : v === "flag" ? "1px solid rgba(245,158,11,0.25)" : v === "skip" ? "1px solid rgba(239,68,68,0.25)" : "1px solid rgba(255,90,31,0.25)",
                    } : { border: "1px solid rgba(255,255,255,0.08)" }}
                  >
                    {v === "all"
                      ? `All (${counts.all})`
                      : `${v === "apply" ? "Apply" : v === "flag" ? "Review" : "Skip"} (${counts[v]})`}
                  </button>
                ))}
              </div>
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 font-mono text-xs text-inkMuted/50 hover:text-ink transition-colors"
              >
                <RotateCcw size={11} /> New Search
              </button>
            </div>

            {/* Flag queue shortcut */}
            {counts.flag > 0 && filter !== "flag" && (
              <div className="mb-4 flex items-center justify-between p-3 bg-yellow-500/5 border border-yellow-500/20 rounded-xl">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={12} className="text-yellow-400" />
                  <span className="font-mono text-xs text-yellow-400">
                    {counts.flag} job{counts.flag !== 1 ? "s" : ""} need your review
                  </span>
                </div>
                <button
                  onClick={() => navigate("/flagged")}
                  className="font-mono text-xs text-yellow-400 border border-yellow-500/25 rounded-lg px-3 py-1 hover:bg-yellow-500/10 transition-colors"
                >
                  Review Queue →
                </button>
              </div>
            )}

            {/* Job cards */}
            <div className="space-y-3">
              {filteredJobs.map((job, i) => {
                const key = job.url || job.title
                return (
                  <JobCard
                    key={key}
                    job={job}
                    index={i}
                    isSaved={savedJobs.has(job.url)}
                    isExpanded={expandedJob === key}
                    onToggleExpand={() => setExpandedJob(prev => prev === key ? null : key)}
                    onToggleSave={toggleSave}
                    onApply={handleApply}
                    onGenerateCL={profile ? handleGenerateCL : undefined}
                    onGenerateOutreach={profile ? handleGenerateOutreach : undefined}
                    onGenerateTailor={profile ? handleGenerateTailor : undefined}
                    onEditCL={coverLetters[key] ? handleEditCL : undefined}
                    coverLetter={coverLetters[key]}
                    generatingCL={generatingCL === key}
                    outreachMessages={outreachMsgs[key]}
                    generatingOutreach={generatingOutreach === key}
                    tailorSuggestions={tailorSuggestions[key]}
                    generatingTailor={generatingTailor === key}
                    platform={platform}
                  />
                )
              })}
            </div>

            {filteredJobs.length === 0 && (
              <div className="text-center py-12 rounded-xl" style={{ border: "1px dashed rgba(255,255,255,0.08)" }}>
                <p className="font-mono text-sm text-white/25">No {filter} jobs in this run.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Cover letter edit modal */}
      <CoverLetterModal
        isOpen={clModalOpen}
        job={clModalJob}
        initialText={clModalJob ? (coverLetters[clModalJob.url || clModalJob.title] ?? "") : ""}
        saving={clSaving}
        onClose={() => setClModalOpen(false)}
        onSave={handleSaveCL}
      />
    </div>
  )
}
