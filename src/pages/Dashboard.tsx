import { useState, useEffect, useRef, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { Navbar } from "@/components/sections/Navbar"
import { Button } from "@/components/ui/button"
import {
  Play, AlertCircle, ExternalLink, RotateCcw, User,
  ChevronDown, Bookmark, Loader2, Copy, Check, FileText,
  CheckSquare, Square, X, Clock, History,
  TrendingUp, Zap, Mail, Sparkles, Search, Flame,
} from "lucide-react"
import { logEntry } from "@/utils/applicationLog"

// ── Types ──────────────────────────────────────────────────────────────────

interface UserProfile {
  fullName?: string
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

interface JobListing {
  title: string
  company: string
  location: string
  salary: string
  url: string
  description: string
  tags: string[]
  score: number
  reason: string
  verdict: "apply" | "flag" | "skip"
  missing_skills: string[]
  matching_skills: string[]
  urgency_signals?: string[]
  applied?: boolean
}

type FilterVerdict = "all" | "apply" | "flag" | "skip"

interface ScheduleConfig {
  enabled: boolean
  time: string       // "HH:MM" 24h
  platform: string
  query: string
  last_run?: string
  last_run_jobs?: number
  next_run?: string
}

// ── API base URL (configured via VITE_API_URL env var) ────────────────────
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:8000"

// ── Constants ──────────────────────────────────────────────────────────────

const PLATFORMS = [
  { value: "internshala", label: "Internshala (India — No Login)" },
  { value: "google", label: "Google Search (India Jobs)" },
  { value: "ycombinator", label: "Y Combinator" },
  { value: "wellfound", label: "Wellfound" },
  { value: "unstop", label: "Unstop" },
  { value: "linkedin", label: "LinkedIn" },
]

const NO_LOGIN_PLATFORMS = new Set(["internshala", "google"])

const VERDICT_COLORS: Record<string, string> = {
  apply: "text-green-400 border-green-500/30 bg-green-500/10",
  flag: "text-yellow-400 border-yellow-500/30 bg-yellow-500/10",
  skip: "text-red-400 border-red-500/30 bg-red-500/10",
}

const VERDICT_LABELS: Record<string, string> = {
  apply: "APPLY",
  flag: "CONSIDER",
  skip: "SKIP",
}

// ── Helpers ────────────────────────────────────────────────────────────────

function loadProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem("applyos_profile")
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function loadSavedJobUrls(): Set<string> {
  try {
    const raw = localStorage.getItem("applyos_saved_jobs")
    return raw ? new Set(JSON.parse(raw)) : new Set()
  } catch {
    return new Set()
  }
}

function persistSavedJobUrls(urls: Set<string>) {
  localStorage.setItem("applyos_saved_jobs", JSON.stringify([...urls]))
}

function ScoreBadge({ score, verdict }: { score: number; verdict: string }) {
  const colors = VERDICT_COLORS[verdict] || VERDICT_COLORS.skip
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-mono uppercase ${colors}`}>
      {score}% · {VERDICT_LABELS[verdict] || verdict}
    </span>
  )
}

// ── Component ──────────────────────────────────────────────────────────────

export function Dashboard() {
  const navigate = useNavigate()
  const [profile] = useState<UserProfile | null>(() => loadProfile())
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Profile readiness gate
  const profileReady = !!(profile?.targetRoles?.length && profile?.skills?.length)

  const [searchQuery, setSearchQuery] = useState("AI engineer intern")
  const [platform, setPlatform] = useState("internshala")
  const [isRunning, setIsRunning] = useState(false)
  const [streamingUrl, setStreamingUrl] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState("")
  const [jobs, setJobs] = useState<JobListing[]>([])
  const [runComplete, setRunComplete] = useState(false)
  const [iframeLoading, setIframeLoading] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [filter, setFilter] = useState<FilterVerdict>("all")
  const [expandedJob, setExpandedJob] = useState<number | null>(null)
  const [savedJobs, setSavedJobs] = useState<Set<string>>(loadSavedJobUrls)

  // Cover letter state
  const [coverLetters, setCoverLetters] = useState<Record<string, string>>({})
  const [generatingCL, setGeneratingCL] = useState<string | null>(null)
  const [clError, setCLError] = useState<Record<string, string>>({})
  const [copiedCL, setCopiedCL] = useState<string | null>(null)

  // Multi-select apply state
  const [selectedJobs, setSelectedJobs] = useState<Set<string>>(new Set())
  const [applyModal, setApplyModal] = useState(false)

  // Scheduled run results
  const [scheduledResult, setScheduledResult] = useState<{
    run_at: string | null; platform: string; query: string; jobs: JobListing[]
  } | null>(null)
  const [showScheduledResults, setShowScheduledResults] = useState(false)

  // Recruiter outreach state
  const [outreachMessages, setOutreachMessages] = useState<Record<string, { short: string; full: string }>>({})
  const [generatingOutreach, setGeneratingOutreach] = useState<string | null>(null)
  const [outreachError, setOutreachError] = useState<Record<string, string>>({})
  const [copiedOutreach, setCopiedOutreach] = useState<string | null>(null)

  // Resume tailoring state
  const [tailorSuggestions, setTailorSuggestions] = useState<Record<string, Record<string, unknown>>>({})
  const [generatingTailor, setGeneratingTailor] = useState<string | null>(null)
  const [tailorError, setTailorError] = useState<Record<string, string>>({})

  // Schedule state
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [schedule, setSchedule] = useState<ScheduleConfig>({
    enabled: false, time: "09:00", platform: "ycombinator", query: "",
  })
  const [scheduleSaving, setScheduleSaving] = useState(false)
  const [scheduleError, setScheduleError] = useState<string | null>(null)

  // Pre-fill search from profile's target roles
  useEffect(() => {
    if (profile?.targetRoles?.length) {
      setSearchQuery(profile.targetRoles[0])
    }
    if (profile?.platforms?.length) {
      const first = profile.platforms[0].toLowerCase()
      if (PLATFORMS.find(p => p.value === first)) {
        setPlatform(first)
      }
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Load schedule + last scheduled results from backend on mount
  useEffect(() => {
    fetch(`${API_BASE}/api/schedule`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setSchedule(data) })
      .catch(() => { /* backend may not be running */ })

    fetch(`${API_BASE}/api/scheduled-results`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.run_at) setScheduledResult(data) })
      .catch(() => { /* backend may not be running */ })
  }, [])

  // Iframe loading fallback
  useEffect(() => {
    if (streamingUrl) {
      setIframeLoading(true)
      const t = setTimeout(() => setIframeLoading(false), 5000)
      return () => clearTimeout(t)
    }
  }, [streamingUrl])

  // Runtime elapsed counter
  useEffect(() => {
    let timer: ReturnType<typeof setInterval>
    if (streamingUrl && isRunning && !runComplete) {
      timer = setInterval(() => setElapsed(prev => prev + 1), 1000)
    } else if (!isRunning) {
      setElapsed(0)
    }
    return () => { if (timer) clearInterval(timer) }
  }, [streamingUrl, isRunning, runComplete])

  // Cleanup polling on unmount
  useEffect(() => {
    return () => { if (pollingRef.current) clearInterval(pollingRef.current) }
  }, [])

  const stopPolling = () => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current)
      pollingRef.current = null
    }
  }

  const pollAgentStatus = (runId: string) => {
    let attempts = 0
    const maxAttempts = 120 // 10 min at 5s intervals

    pollingRef.current = setInterval(async () => {
      attempts++
      try {
        const res = await fetch(`${API_BASE}/api/run-status/${runId}`)
        const data = await res.json()

        const url = data.streamingUrl || data.streaming_url
        if (url) setStreamingUrl(url)
        if (data.status) setStatus(data.status)

        if (data.jobs?.length > 0) {
          setJobs(data.jobs)
          setRunComplete(true)
          setIsRunning(false)
          stopPolling()
        } else if (data.error) {
          setError(data.error)
          setIsRunning(false)
          stopPolling()
        } else if (data.status === "No jobs found — try a different query") {
          setError("No jobs found. Try a different search query or platform.")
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
  }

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
    setSelectedJobs(new Set())
    setStatus("Launching agent...")

    try {
      const body: Record<string, unknown> = {
        platform,
        search_query: searchQuery.trim(),
        mode: "search",
      }
      if (profile) body.profile = profile

      const res = await fetch(`${API_BASE}/api/run-agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.detail || "Failed to start agent")
      }

      const data = await res.json()
      setStatus("Agent initialized — waiting for stream...")
      pollAgentStatus(data.runId || "current_session")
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
    setSelectedJobs(new Set())
  }

  // ── Save / bookmark ──────────────────────────────────────────────────────

  const toggleSave = (job: JobListing) => {
    setSavedJobs(prev => {
      const next = new Set(prev)
      if (next.has(job.url)) {
        next.delete(job.url)
      } else {
        next.add(job.url)
        logEntry({
          url: job.url, title: job.title, company: job.company,
          location: job.location, salary: job.salary, score: job.score,
          verdict: job.verdict, reason: job.reason, tags: job.tags || [],
          matching_skills: job.matching_skills || [],
          missing_skills: job.missing_skills || [],
          description: job.description,
          status: "saved", timestamp: new Date().toISOString(), platform,
        })
      }
      persistSavedJobUrls(next)
      return next
    })
  }

  // ── Cover letter ─────────────────────────────────────────────────────────

  const handleGenerateCL = async (job: JobListing) => {
    if (!profile) return
    setGeneratingCL(job.url)
    setCLError(prev => { const n = { ...prev }; delete n[job.url]; return n })
    try {
      const res = await fetch(`${API_BASE}/api/generate-cover-letter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job, profile }),
      })
      if (!res.ok) {
        const e = await res.json()
        throw new Error(e.detail || "Generation failed")
      }
      const data = await res.json()
      setCoverLetters(prev => ({ ...prev, [job.url]: data.letter }))
    } catch (e) {
      setCLError(prev => ({ ...prev, [job.url]: e instanceof Error ? e.message : "Failed to generate" }))
    } finally {
      setGeneratingCL(null)
    }
  }

  const handleCopyCL = (url: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedCL(url)
      setTimeout(() => setCopiedCL(null), 2000)
    })
  }

  // ── Multi-select apply ───────────────────────────────────────────────────

  const toggleSelectJob = (url: string) => {
    setSelectedJobs(prev => {
      const next = new Set(prev)
      if (next.has(url)) next.delete(url)
      else next.add(url)
      return next
    })
  }

  const handleConfirmApply = () => {
    const selected = jobs.filter(j => selectedJobs.has(j.url))
    selected.forEach(job => {
      window.open(job.url, "_blank", "noopener,noreferrer")
      logEntry({
        url: job.url, title: job.title, company: job.company,
        location: job.location, salary: job.salary, score: job.score,
        verdict: job.verdict, reason: job.reason, tags: job.tags || [],
        matching_skills: job.matching_skills || [],
        missing_skills: job.missing_skills || [],
        description: job.description,
        status: "applied", timestamp: new Date().toISOString(), platform,
      })
    })
    setApplyModal(false)
    setSelectedJobs(new Set())
  }

  // ── Scheduler ────────────────────────────────────────────────────────────

  const handleSaveSchedule = async () => {
    setScheduleSaving(true)
    setScheduleError(null)
    try {
      const body = { ...schedule, query: schedule.query || searchQuery, profile: profile || undefined }
      const res = await fetch(`${API_BASE}/api/schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const e = await res.json()
        throw new Error(e.detail || "Failed to save schedule")
      }
      const data = await res.json()
      setSchedule(data)
    } catch (e) {
      setScheduleError(e instanceof Error ? e.message : "Schedule save failed — is the backend running?")
    } finally {
      setScheduleSaving(false)
    }
  }

  // ── Recruiter outreach ───────────────────────────────────────────────────

  const handleGenerateOutreach = async (job: JobListing) => {
    if (!profile) return
    const key = job.url || job.title
    setGeneratingOutreach(key)
    setOutreachError(prev => { const n = { ...prev }; delete n[key]; return n })
    try {
      const res = await fetch(`${API_BASE}/api/recruiter-outreach`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job, profile }),
      })
      if (!res.ok) {
        const e = await res.json()
        throw new Error(e.detail || "Generation failed")
      }
      const data = await res.json()
      setOutreachMessages(prev => ({ ...prev, [key]: data.outreach }))
    } catch (e) {
      setOutreachError(prev => ({ ...prev, [key]: e instanceof Error ? e.message : "Failed" }))
    } finally {
      setGeneratingOutreach(null)
    }
  }

  const handleCopyOutreach = (key: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedOutreach(key)
      setTimeout(() => setCopiedOutreach(null), 2000)
    })
  }

  // ── Resume tailoring ─────────────────────────────────────────────────────

  const handleGenerateTailor = async (job: JobListing) => {
    if (!profile) return
    const key = job.url || job.title
    setGeneratingTailor(key)
    setTailorError(prev => { const n = { ...prev }; delete n[key]; return n })
    try {
      const res = await fetch(`${API_BASE}/api/tailor-resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job, profile }),
      })
      if (!res.ok) {
        const e = await res.json()
        throw new Error(e.detail || "Generation failed")
      }
      const data = await res.json()
      setTailorSuggestions(prev => ({ ...prev, [key]: data.suggestions }))
    } catch (e) {
      setTailorError(prev => ({ ...prev, [key]: e instanceof Error ? e.message : "Failed" }))
    } finally {
      setGeneratingTailor(null)
    }
  }

  // ── Filtered jobs ────────────────────────────────────────────────────────

  const filteredJobs = filter === "all" ? jobs : jobs.filter(j => j.verdict === filter)
  const counts = {
    all: jobs.length,
    apply: jobs.filter(j => j.verdict === "apply").length,
    flag: jobs.filter(j => j.verdict === "flag").length,
    skip: jobs.filter(j => j.verdict === "skip").length,
  }

  // ── Hot Opportunities ─────────────────────────────────────────────────────
  const hotInsights = useMemo(() => {
    if (!jobs.length) return null
    const highMatch = jobs.filter(j => j.score >= 80 && j.verdict === "apply")
    const closingSoon = jobs.filter(j => {
      const signals = j.urgency_signals || []
      const desc = (j.description || "").toLowerCase()
      const urgencyKeywords = ["closing", "deadline", "last date", "urgent", "rolling", "limited", "apply soon", "hurry", "expir"]
      return signals.length > 0 || urgencyKeywords.some(k => desc.includes(k))
    })
    // Trending companies: count company mentions and flag known hot companies
    const companyCounts: Record<string, number> = {}
    jobs.forEach(j => { companyCounts[j.company] = (companyCounts[j.company] || 0) + 1 })
    const trendingCompanies = Object.entries(companyCounts)
      .filter(([, count]) => count > 1)
      .map(([name]) => name)
    // Also pick top-scored companies as "trending"
    const topByScore = [...jobs].sort((a, b) => b.score - a.score).slice(0, 3).map(j => j.company)
    const allTrending = [...new Set([...trendingCompanies, ...topByScore])].slice(0, 4)

    return { highMatch, closingSoon, trendingCompanies: allTrending }
  }, [jobs])

  const selectedList = jobs.filter(j => selectedJobs.has(j.url))

  const FilterTabs = () => (
    <div className="flex gap-2 mb-6">
      {(["all", "apply", "flag", "skip"] as FilterVerdict[]).map(v => (
        <button
          key={v}
          onClick={() => setFilter(v)}
          className={`font-mono text-xs uppercase tracking-widest px-3 py-1.5 rounded-lg border transition-all ${
            filter === v
              ? v === "apply" ? "border-green-500/50 bg-green-500/15 text-green-400"
                : v === "flag" ? "border-yellow-500/50 bg-yellow-500/15 text-yellow-400"
                : v === "skip" ? "border-red-500/50 bg-red-500/15 text-red-400"
                : "border-accent/50 bg-accent/15 text-accent"
              : "border-ink/15 text-inkMuted/50 hover:border-ink/25"
          }`}
        >
          {v === "all" ? `All (${counts.all})` : `${VERDICT_LABELS[v]} (${counts[v]})`}
        </button>
      ))}
    </div>
  )

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <div className="max-w-5xl mx-auto px-6 pt-24 pb-16">

        {/* Header */}
        <div className="mb-8 flex items-start justify-between">
          <div>
            <div className="font-mono text-xs text-accent uppercase tracking-widest mb-2">
              // TinyFish Engine — Live Orchestration
            </div>
            <h1 className="font-display font-900 text-4xl uppercase text-ink mb-1">
              Agent Dashboard
            </h1>
            <p className="font-body text-sm text-inkMuted">
              {profile?.fullName
                ? `Ready for ${profile.fullName} · ${profile.skills?.slice(0, 3).join(", ") || "configure profile"}`
                : "Monitor your agent in real-time."}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => navigate("/applications")}
              className="flex items-center gap-1.5 font-mono text-xs text-inkMuted/70 border border-ink/10 rounded-lg px-3 py-2 hover:text-ink hover:border-ink/25 transition-colors"
            >
              <History size={12} />
              History
            </button>
            {!profile && (
              <button
                onClick={() => navigate("/profile/setup")}
                className="flex items-center gap-2 font-mono text-xs text-accent border border-accent/30 rounded-lg px-3 py-2 hover:bg-accent/10 transition-colors"
              >
                <User size={12} />
                Set Up Profile
              </button>
            )}
          </div>
        </div>

        {/* Profile incomplete banner */}
        {!profileReady && !isRunning && !runComplete && (
          <div className="mb-4 flex items-center justify-between p-4 bg-yellow-500/8 border border-yellow-500/25 rounded-xl">
            <div className="flex items-center gap-3">
              <AlertCircle size={14} className="text-yellow-400 flex-shrink-0" />
              <span className="font-mono text-xs text-inkMuted">
                {!profile
                  ? "No profile found. Add skills and target roles to enable AI scoring."
                  : "Profile incomplete — add Target Roles and Skills for accurate scoring."}
              </span>
            </div>
            <button
              onClick={() => navigate("/profile/setup")}
              className="flex-shrink-0 font-mono text-xs uppercase tracking-widest text-yellow-400 border border-yellow-500/30 rounded-lg px-3 py-1.5 hover:bg-yellow-500/10 transition-colors"
            >
              Complete Profile →
            </button>
          </div>
        )}

        {/* Profile Summary Banner */}
        {profile && profileReady && !isRunning && !runComplete && (
          <div className="mb-4 flex items-center justify-between p-3 bg-accent/5 border border-accent/20 rounded-xl">
            <div className="flex items-center gap-3">
              <User size={14} className="text-accent" />
              <span className="font-mono text-xs text-inkMuted">
                Scoring against: <span className="text-accent">{profile.fullName || "Your Profile"}</span>
                {profile.skills?.length ? ` · ${profile.skills.length} skills` : ""}
                {profile.targetRoles?.length ? ` · ${profile.targetRoles.join(", ")}` : ""}
              </span>
            </div>
            <button
              onClick={() => navigate("/profile/setup")}
              className="font-mono text-xs text-inkMuted/50 hover:text-accent transition-colors uppercase tracking-tight"
            >
              Edit Profile
            </button>
          </div>
        )}

        {/* Last Scheduled Run Results */}
        {scheduledResult?.run_at && !isRunning && !runComplete && (
          <div className="mb-4 border border-accent/20 rounded-xl overflow-hidden">
            <button
              onClick={() => setShowScheduledResults(o => !o)}
              className="w-full flex items-center justify-between p-4 bg-accent/5 hover:bg-accent/8 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Clock size={13} className="text-accent" />
                <div className="text-left">
                  <span className="font-mono text-xs text-accent uppercase tracking-widest">Last Scheduled Run</span>
                  <span className="font-mono text-xs text-inkMuted/60 ml-3">
                    {new Date(scheduledResult.run_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    {" · "}{scheduledResult.jobs.length} jobs found
                    {" · "}<span className="capitalize">{scheduledResult.platform}</span>
                    {scheduledResult.query ? ` · "${scheduledResult.query}"` : ""}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={e => {
                    e.stopPropagation()
                    setJobs(scheduledResult.jobs)
                    setRunComplete(true)
                    setShowScheduledResults(false)
                  }}
                  className="font-mono text-xs uppercase tracking-widest text-accent border border-accent/30 rounded-lg px-3 py-1 hover:bg-accent/10 transition-colors"
                >
                  Load into Dashboard →
                </button>
                <ChevronDown size={13} className={`text-inkMuted/50 transition-transform ${showScheduledResults ? "rotate-180" : ""}`} />
              </div>
            </button>

            {showScheduledResults && scheduledResult.jobs.length > 0 && (
              <div className="border-t border-accent/10 p-4 space-y-2 max-h-72 overflow-y-auto">
                {scheduledResult.jobs.map((job, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-surface border border-ink/8 rounded-lg">
                    <div className="flex-1 min-w-0 pr-4">
                      <div className="font-display font-700 text-sm text-ink truncate">{job.title}</div>
                      <div className="font-body text-xs text-inkMuted truncate">{job.company} · {job.location}</div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`font-mono text-xs px-2 py-0.5 rounded-full border ${
                        job.verdict === "apply" ? "text-green-400 border-green-500/30 bg-green-500/10"
                        : job.verdict === "flag" ? "text-yellow-400 border-yellow-500/30 bg-yellow-500/10"
                        : "text-red-400 border-red-500/30 bg-red-500/10"
                      }`}>
                        {job.score}%
                      </span>
                      {job.url && (
                        <a href={job.url} target="_blank" rel="noopener noreferrer"
                          className="font-mono text-xs text-inkMuted/50 hover:text-accent transition-colors">
                          <ExternalLink size={11} />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Search Config */}
        {!isRunning && !runComplete && (
          <div className="border border-ink/10 rounded-2xl p-6 bg-surface mb-6">
            <div className="font-display font-700 text-base uppercase tracking-wide text-ink mb-4">
              Search Parameters
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="font-mono text-xs text-inkMuted uppercase tracking-widest block mb-2">
                  Search Query
                </label>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleRunAgent()}
                  className="w-full rounded-lg bg-white border border-ink/15 px-4 h-11 font-body text-sm text-ink focus:outline-none focus:border-accent"
                  placeholder="e.g. Frontend Engineer Intern"
                />
              </div>
              <div>
                <label className="font-mono text-xs text-inkMuted uppercase tracking-widest block mb-2">
                  Platform
                </label>
                <div className="relative">
                  <select
                    value={platform}
                    onChange={e => setPlatform(e.target.value)}
                    className="w-full rounded-lg bg-white border border-ink/15 px-4 h-11 font-body text-sm text-ink focus:outline-none focus:border-accent appearance-none cursor-pointer pr-8"
                  >
                    {PLATFORMS.map(p => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-inkMuted/70 pointer-events-none" />
                </div>
              </div>
            </div>

            {profile && (
              <div className="mb-4 flex flex-wrap gap-2">
                {(profile.targetRoles || []).map(r => (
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
            )}

            <Button
              onClick={handleRunAgent}
              disabled={!searchQuery.trim()}
              title={!profileReady ? "Complete your profile first for best results" : undefined}
              className="w-full h-12 disabled:opacity-40"
            >
              {NO_LOGIN_PLATFORMS.has(platform) ? <Search size={16} className="mr-2" /> : <Play size={16} className="mr-2" />}
              {platform === "internshala" ? "SEARCH INTERNSHALA" : platform === "google" ? "SEARCH GOOGLE JOBS" : "DEPLOY AGENT"}
            </Button>
            {NO_LOGIN_PLATFORMS.has(platform) && (
              <p className="font-mono text-[11px] text-inkMuted/50 text-center mt-2">
                {platform === "internshala"
                  ? "Searches Internshala directly — no login needed. India internships & jobs only."
                  : "Searches Google for Indian job listings on Internshala, Naukri, LinkedIn — no login required."}
              </p>
            )}

            {/* Daily Schedule section */}
            <div className="mt-4 border-t border-ink/10 pt-4">
              <button
                onClick={() => setScheduleOpen(o => !o)}
                className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-inkMuted/70 hover:text-ink/70 transition-colors w-full"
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
                      style={{
                        flexShrink: 0,
                        display: "inline-flex",
                        alignItems: "center",
                        width: "40px",
                        height: "22px",
                        borderRadius: "999px",
                        padding: "2px",
                        border: "none",
                        cursor: "pointer",
                        backgroundColor: schedule.enabled ? "#E87040" : "rgba(0,0,0,0.15)",
                        transition: "background-color 0.25s ease",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          width: "18px",
                          height: "18px",
                          borderRadius: "50%",
                          backgroundColor: "#ffffff",
                          boxShadow: "0 1px 3px rgba(0,0,0,0.25)",
                          transition: "transform 0.25s ease",
                          transform: schedule.enabled ? "translateX(18px)" : "translateX(0px)",
                        }}
                      />
                    </button>
                    <span className="font-mono text-xs text-inkMuted">Auto-run daily</span>
                  </div>

                  {schedule.enabled && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="font-mono text-xs text-inkMuted/70 uppercase tracking-widest block mb-1">Time</label>
                          <input
                            type="time"
                            value={schedule.time}
                            onChange={e => setSchedule(s => ({ ...s, time: e.target.value }))}
                            className="w-full rounded-lg bg-white border border-ink/15 px-3 h-9 font-mono text-xs text-ink focus:outline-none focus:border-accent"
                          />
                        </div>
                        <div>
                          <label className="font-mono text-xs text-inkMuted/70 uppercase tracking-widest block mb-1">Platform</label>
                          <select
                            value={schedule.platform}
                            onChange={e => setSchedule(s => ({ ...s, platform: e.target.value }))}
                            className="w-full rounded-lg bg-white border border-ink/15 px-3 h-9 font-mono text-xs text-ink focus:outline-none focus:border-accent appearance-none cursor-pointer"
                          >
                            {PLATFORMS.map(p => (
                              <option key={p.value} value={p.value}>{p.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="font-mono text-xs text-inkMuted/70 uppercase tracking-widest block mb-1">Search Query</label>
                        <input
                          type="text"
                          value={schedule.query}
                          onChange={e => setSchedule(s => ({ ...s, query: e.target.value }))}
                          placeholder={searchQuery || "e.g. AI intern"}
                          className="w-full rounded-lg bg-white border border-ink/15 px-3 h-9 font-mono text-xs text-ink focus:outline-none focus:border-accent placeholder:text-inkMuted/30"
                        />
                      </div>
                    </>
                  )}

                  {scheduleError && (
                    <p className="font-mono text-xs text-red-400 flex items-center gap-1">
                      <AlertCircle size={10} /> {scheduleError}
                    </p>
                  )}

                  {schedule.last_run && (
                    <p className="font-mono text-xs text-inkMuted/50">
                      Last run: {new Date(schedule.last_run).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                      {schedule.last_run_jobs !== undefined ? ` — ${schedule.last_run_jobs} jobs found` : ""}
                    </p>
                  )}

                  {schedule.next_run && schedule.enabled && (
                    <p className="font-mono text-xs text-accent/70">
                      Next run: {new Date(schedule.next_run).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  )}

                  <div className="flex items-start gap-2 p-2 bg-ink/5 rounded-lg border border-ink/10">
                    <AlertCircle size={10} className="text-inkMuted/40 flex-shrink-0 mt-0.5" />
                    <span className="font-mono text-[11px] text-inkMuted/40 leading-relaxed">
                      Backend must be running for scheduled jobs to execute. Results appear on your next Dashboard visit.
                    </span>
                  </div>

                  <Button
                    size="sm"
                    onClick={handleSaveSchedule}
                    disabled={scheduleSaving}
                    className="h-8 text-xs font-mono uppercase bg-accent hover:bg-accentDark w-full"
                  >
                    {scheduleSaving ? <><Loader2 size={11} className="mr-1.5 animate-spin" /> Saving...</> : "Save Schedule"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Status Bar */}
        {isRunning && (
          <div className="mb-6 flex items-center justify-between p-4 bg-accent/5 border border-accent/20 rounded-xl">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="font-mono text-xs text-ink italic">{status || "Agent running..."}</span>
            </div>
            <div className="font-mono text-xs text-inkMuted/70">
              {Math.floor(elapsed / 60)}m {elapsed % 60}s
            </div>
            <button
              onClick={handleReset}
              className="font-mono text-xs text-inkMuted/50 hover:text-ink/60 uppercase tracking-tighter transition-colors"
            >
              [ Terminate ]
            </button>
          </div>
        )}

        {/* Live Stream — persists after completion */}
        {streamingUrl && !error && (
          <div className="mb-4">
            <div className="font-mono text-xs uppercase tracking-[0.2em] mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {runComplete
                  ? <><div className="w-1.5 h-1.5 rounded-full bg-green-500" /><span className="text-green-400">Session Complete</span></>
                  : <><div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" /><span className="text-accent">Live Visual Feed</span></>
                }
              </div>
              {runComplete && (
                <Button variant="outline" size="sm" onClick={handleReset} className="h-7 text-xs border-ink/10 text-inkMuted/70 hover:text-ink">
                  <RotateCcw size={11} className="mr-1.5" /> New Search
                </Button>
              )}
            </div>
            <div className="w-full h-[540px] relative rounded-[12px] overflow-hidden border border-ink/10 bg-[#1A1814]">
              {iframeLoading && (
                <div className="absolute inset-0 z-10 bg-[#2D2B27] flex flex-col items-center justify-center gap-4">
                  <div className="w-10 h-10 rounded-full border-2 border-ink/15 border-t-accent animate-spin" />
                  <div className="font-mono text-xs text-inkMuted uppercase tracking-widest">Loading Stream...</div>
                </div>
              )}
              <iframe
                key={streamingUrl}
                src={streamingUrl}
                className="absolute inset-0 w-full h-full border-none rounded-[12px]"
                allow="autoplay; camera; microphone; display-capture; fullscreen"
                allowFullScreen
                onLoad={() => setIframeLoading(false)}
                referrerPolicy="no-referrer-when-downgrade"
                sandbox="allow-same-origin allow-scripts allow-forms"
                title="TinyFish Live Stream"
              />
            </div>

            {/* Score cards appear directly below stream on completion */}
            {runComplete && jobs.length > 0 && (
              <div className="mt-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display font-900 text-2xl uppercase text-ink">
                    {jobs.length} Roles Found
                  </h2>
                </div>
                <FilterTabs />
                {hotInsights && (hotInsights.highMatch.length > 0 || hotInsights.closingSoon.length > 0 || hotInsights.trendingCompanies.length > 0) && (
                  <div className="mb-6 rounded-2xl overflow-hidden border-2 border-amber-500 shadow-lg">
                    <div className="flex items-center gap-3 px-5 py-3" style={{ background: "linear-gradient(90deg, #b45309, #d97706, #f59e0b)" }}>
                      <Flame size={18} className="text-white" />
                      <span className="font-display font-900 text-sm uppercase tracking-widest text-white">🔥 Hot Opportunities</span>
                      <span className="ml-auto font-mono text-[11px] text-white/80 uppercase tracking-wide">AI-picked just for you</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x divide-amber-200 bg-amber-50">
                      {hotInsights.highMatch.length > 0 && (
                        <div className="p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-7 h-7 rounded-full bg-green-600 flex items-center justify-center flex-shrink-0">
                              <Zap size={13} className="text-white" />
                            </div>
                            <span className="font-display font-800 text-sm uppercase text-green-800">Strong Match</span>
                          </div>
                          <div className="space-y-2">
                            {hotInsights.highMatch.slice(0, 3).map((j, i) => (
                              <div key={i} className="flex items-start gap-2">
                                <span className="flex-shrink-0 font-mono text-xs font-bold text-white bg-green-600 px-1.5 py-0.5 rounded">{j.score}%</span>
                                <span className="font-body text-xs text-ink font-medium leading-tight">{j.title} <span className="text-ink/60">@ {j.company}</span></span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {hotInsights.closingSoon.length > 0 && (
                        <div className="p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-7 h-7 rounded-full bg-red-600 flex items-center justify-center flex-shrink-0">
                              <Clock size={13} className="text-white" />
                            </div>
                            <span className="font-display font-800 text-sm uppercase text-red-800">Closing Soon</span>
                          </div>
                          <div className="space-y-2">
                            {hotInsights.closingSoon.slice(0, 3).map((j, i) => (
                              <div key={i} className="flex items-start gap-2">
                                <span className="flex-shrink-0 font-mono text-xs font-bold text-white bg-red-600 px-1.5 py-0.5 rounded">!</span>
                                <span className="font-body text-xs text-ink font-medium leading-tight">{j.title} <span className="text-ink/60">@ {j.company}</span></span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {hotInsights.trendingCompanies.length > 0 && (
                        <div className="p-4">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0">
                              <TrendingUp size={13} className="text-white" />
                            </div>
                            <span className="font-display font-800 text-sm uppercase text-blue-800">Top Companies</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {hotInsights.trendingCompanies.map((c, i) => (
                              <span key={i} className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-600 text-white">{c}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Connecting Spinner — only before stream URL arrives */}
        {isRunning && !streamingUrl && !runComplete && (
          <div className="h-[200px] border border-dashed border-ink/15 rounded-2xl flex flex-col items-center justify-center gap-4 mb-8">
            <div className="w-8 h-8 rounded-full border-2 border-ink/10 border-t-accent animate-spin" />
            <div className="font-mono text-xs text-inkMuted/70 uppercase tracking-widest">
              {status || "Connecting..."}
            </div>
          </div>
        )}

        {/* Results — inline after stream (or standalone if no stream) */}
        {runComplete && jobs.length > 0 && (
          <div className={streamingUrl ? "" : "mt-8 animate-in fade-in slide-in-from-bottom-4 duration-700"}>

            {!streamingUrl && (
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-900 text-2xl uppercase text-ink">
                  {jobs.length} Roles Found
                </h2>
                <Button variant="outline" size="sm" onClick={handleReset} className="h-8 border-ink/10 text-inkMuted/70 hover:text-ink">
                  <RotateCcw size={12} className="mr-2" /> New Search
                </Button>
              </div>
            )}

            {!streamingUrl && <FilterTabs />}

            {/* Hot Opportunities */}
            {hotInsights && (hotInsights.highMatch.length > 0 || hotInsights.closingSoon.length > 0 || hotInsights.trendingCompanies.length > 0) && (
              <div className="mb-6 rounded-2xl overflow-hidden border-2 border-amber-500 shadow-lg">
                {/* Header */}
                <div className="flex items-center gap-3 px-5 py-3" style={{ background: "linear-gradient(90deg, #b45309, #d97706, #f59e0b)" }}>
                  <Flame size={18} className="text-white" />
                  <span className="font-display font-900 text-sm uppercase tracking-widest text-white">🔥 Hot Opportunities</span>
                  <span className="ml-auto font-mono text-[11px] text-white/80 uppercase tracking-wide">AI-picked just for you</span>
                </div>
                {/* Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x divide-amber-200 bg-amber-50">
                  {hotInsights.highMatch.length > 0 && (
                    <div className="p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-7 h-7 rounded-full bg-green-600 flex items-center justify-center flex-shrink-0">
                          <Zap size={13} className="text-white" />
                        </div>
                        <span className="font-display font-800 text-sm uppercase text-green-800">Strong Match</span>
                      </div>
                      <div className="space-y-2">
                        {hotInsights.highMatch.slice(0, 3).map((j, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className="flex-shrink-0 font-mono text-xs font-bold text-white bg-green-600 px-1.5 py-0.5 rounded">{j.score}%</span>
                            <span className="font-body text-xs text-ink font-medium leading-tight">{j.title} <span className="text-ink/60">@ {j.company}</span></span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {hotInsights.closingSoon.length > 0 && (
                    <div className="p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-7 h-7 rounded-full bg-red-600 flex items-center justify-center flex-shrink-0">
                          <Clock size={13} className="text-white" />
                        </div>
                        <span className="font-display font-800 text-sm uppercase text-red-800">Closing Soon</span>
                      </div>
                      <div className="space-y-2">
                        {hotInsights.closingSoon.slice(0, 3).map((j, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className="flex-shrink-0 font-mono text-xs font-bold text-white bg-red-600 px-1.5 py-0.5 rounded">!</span>
                            <span className="font-body text-xs text-ink font-medium leading-tight">{j.title} <span className="text-ink/60">@ {j.company}</span></span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {hotInsights.trendingCompanies.length > 0 && (
                    <div className="p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0">
                          <TrendingUp size={13} className="text-white" />
                        </div>
                        <span className="font-display font-800 text-sm uppercase text-blue-800">Top Companies</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {hotInsights.trendingCompanies.map((c, i) => (
                          <span key={i} className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-600 text-white">{c}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Job Cards */}
            <div className="flex flex-col gap-4">
              {filteredJobs.map((job, i) => {
                const isSelectable = job.verdict === "apply" || job.verdict === "flag"
                const isSelected = selectedJobs.has(job.url)

                return (
                  <div
                    key={i}
                    className={`group border rounded-xl p-5 transition-all ${
                      isSelected
                        ? "border-accent/50 bg-accent/5"
                        : "border-ink/10 bg-surface hover:border-accent/30"
                    }`}
                  >
                    {/* Top row */}
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1 min-w-0 pr-2 flex items-start gap-2">
                        {isSelectable && (
                          <button
                            onClick={() => toggleSelectJob(job.url)}
                            className={`flex-shrink-0 mt-0.5 transition-colors ${isSelected ? "text-accent" : "text-inkMuted/30 hover:text-inkMuted"}`}
                          >
                            {isSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                          </button>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-display font-800 text-base uppercase text-ink leading-tight truncate group-hover:text-accent transition-colors">
                            {job.title}
                          </h3>
                          <p className="font-body text-sm text-ink truncate">{job.company}</p>
                        </div>
                      </div>
                      <ScoreBadge score={job.score} verdict={job.verdict} />
                    </div>

                    {/* Meta */}
                    <div className="flex items-center gap-3 mb-3 flex-wrap">
                      <span className="font-mono text-xs text-ink uppercase">{job.location}</span>
                      {job.salary && (
                        <span className="font-mono text-xs text-green-500 uppercase">{job.salary}</span>
                      )}
                      {(job.urgency_signals?.length ?? 0) > 0 && (
                        <span className="flex items-center gap-1 font-mono text-[11px] text-red-400 border border-red-500/30 bg-red-500/8 px-1.5 py-0.5 rounded uppercase">
                          <Clock size={9} /> Closing Soon
                        </span>
                      )}
                      {job.score >= 80 && job.verdict === "apply" && (
                        <span className="flex items-center gap-1 font-mono text-[11px] text-amber-400 border border-amber-500/30 bg-amber-500/8 px-1.5 py-0.5 rounded uppercase">
                          <Flame size={9} /> Hot
                        </span>
                      )}
                    </div>

                    {/* Description */}
                    <p className="font-body text-xs text-ink line-clamp-2 mb-3">{job.description}</p>

                    {/* Score reason */}
                    {job.reason && (
                      <p className="font-mono text-xs text-ink/70 italic mb-3 line-clamp-1">
                        ↳ {job.reason}
                      </p>
                    )}

                    {/* Tags */}
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {(job.tags || []).slice(0, 4).map((tag, ti) => (
                        <span
                          key={ti}
                          className={`font-mono text-[11px] px-2 py-0.5 rounded border uppercase ${
                            (job.matching_skills || []).includes(tag)
                              ? "border-green-500/40 bg-green-500/10 text-green-700"
                              : "border-ink/20 bg-ink/8 text-ink"
                          }`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    {/* Card actions */}
                    <div className="flex items-center justify-between pt-3 border-t border-ink/10 mt-2">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setExpandedJob(expandedJob === i ? null : i)}
                          className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wide px-3 py-1.5 rounded-lg bg-ink text-white hover:bg-ink/80 transition-colors"
                        >
                          {expandedJob === i ? "↑ Less" : "↓ Details"}
                        </button>
                        <button
                          onClick={() => toggleSave(job)}
                          className={`flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wide px-3 py-1.5 rounded-lg border-2 transition-colors ${
                            savedJobs.has(job.url)
                              ? "bg-accent text-white border-accent hover:bg-accentDark"
                              : "bg-white text-ink border-ink hover:bg-ink hover:text-white"
                          }`}
                        >
                          <Bookmark size={11} fill={savedJobs.has(job.url) ? "currentColor" : "none"} />
                          {savedJobs.has(job.url) ? "Saved" : "Save"}
                        </button>
                      </div>
                      {job.url && (
                        <a
                          href={job.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => logEntry({
                            url: job.url, title: job.title, company: job.company,
                            location: job.location, salary: job.salary, score: job.score,
                            verdict: job.verdict, reason: job.reason, tags: job.tags || [],
                            matching_skills: job.matching_skills || [],
                            missing_skills: job.missing_skills || [],
                            description: job.description,
                            status: "applied", timestamp: new Date().toISOString(), platform,
                          })}
                          className={`flex items-center gap-1.5 font-mono text-xs uppercase tracking-tight px-3 py-1.5 rounded-lg border transition-all ${
                            job.verdict === "apply"
                              ? "border-green-500/40 bg-green-500/15 text-green-400 hover:bg-green-500/25"
                              : job.verdict === "flag"
                              ? "border-yellow-500/30 bg-yellow-500/10 text-yellow-400 hover:bg-yellow-500/20"
                              : "border-ink/10 text-inkMuted/50 hover:border-ink/25 hover:text-ink/60"
                          }`}
                        >
                          {job.verdict === "apply" ? "Apply Now" : job.verdict === "flag" ? "Consider" : "View"}
                          <ExternalLink size={9} />
                        </a>
                      )}
                    </div>

                    {/* Expanded panel */}
                    {expandedJob === i && (
                      <div className="mt-4 pt-4 border-t border-ink/10 space-y-3">
                        {(job.matching_skills || []).length > 0 && (
                          <div>
                            <div className="font-mono text-[11px] text-green-400 uppercase tracking-widest mb-1">
                              Matching Skills
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {job.matching_skills.map((s, si) => (
                                <span key={si} className="font-mono text-[11px] px-2 py-0.5 rounded border border-green-500/40 bg-green-500/10 text-green-700 uppercase">
                                  {s}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {(job.missing_skills || []).length > 0 && (
                          <div>
                            <div className="font-mono text-[11px] text-red-400 uppercase tracking-widest mb-1">
                              Missing Skills
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {job.missing_skills.map((s, si) => (
                                <span key={si} className="font-mono text-[11px] px-2 py-0.5 rounded border border-red-500/40 bg-red-500/10 text-red-700 uppercase">
                                  {s}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {job.description && (
                          <div>
                            <div className="font-mono text-[11px] text-ink/50 uppercase tracking-widest mb-1">
                              Full Description
                            </div>
                            <p className="font-body text-xs text-ink leading-relaxed">{job.description}</p>
                          </div>
                        )}

                        {/* Recruiter Outreach */}
                        <div className="pt-2 border-t border-ink/10">
                          <div className="font-mono text-[11px] text-ink/60 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                            <Mail size={9} /> Recruiter Outreach
                          </div>
                          {outreachMessages[job.url || job.title] ? (
                            <div className="space-y-2">
                              <div>
                                <div className="font-mono text-[10px] text-ink/50 uppercase mb-1">Connection Note (short)</div>
                                <div className="bg-white border border-ink/15 rounded-lg p-2.5 font-body text-xs text-ink leading-relaxed">
                                  {outreachMessages[job.url || job.title].short}
                                </div>
                                <button
                                  onClick={() => handleCopyOutreach(`${job.url}-short`, outreachMessages[job.url || job.title].short)}
                                  className="mt-1 flex items-center gap-1 font-mono text-[11px] text-inkMuted/50 hover:text-accent transition-colors"
                                >
                                  {copiedOutreach === `${job.url}-short` ? <><Check size={9} className="text-green-400" /> Copied!</> : <><Copy size={9} /> Copy</>}
                                </button>
                              </div>
                              <div>
                                <div className="font-mono text-[10px] text-ink/50 uppercase mb-1">InMail / Full Message</div>
                                <div className="bg-white border border-ink/15 rounded-lg p-2.5 font-body text-xs text-ink leading-relaxed">
                                  {outreachMessages[job.url || job.title].full}
                                </div>
                                <button
                                  onClick={() => handleCopyOutreach(`${job.url}-full`, outreachMessages[job.url || job.title].full)}
                                  className="mt-1 flex items-center gap-1 font-mono text-[11px] text-inkMuted/50 hover:text-accent transition-colors"
                                >
                                  {copiedOutreach === `${job.url}-full` ? <><Check size={9} className="text-green-400" /> Copied!</> : <><Copy size={9} /> Copy</>}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div>
                              {outreachError[job.url || job.title] && (
                                <p className="font-mono text-xs text-red-400 mb-2 flex items-center gap-1"><AlertCircle size={9} /> {outreachError[job.url || job.title]}</p>
                              )}
                              <button
                                onClick={() => handleGenerateOutreach(job)}
                                disabled={generatingOutreach === (job.url || job.title) || !profile}
                                className="flex items-center gap-1.5 font-mono text-xs uppercase px-3 py-2 rounded-lg border border-blue-500/30 bg-blue-500/8 text-blue-400 hover:bg-blue-500/15 transition-all disabled:opacity-40"
                              >
                                {generatingOutreach === (job.url || job.title)
                                  ? <><Loader2 size={10} className="animate-spin" /> Generating...</>
                                  : <><Mail size={10} /> Generate Outreach Message</>
                                }
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Resume Tailoring */}
                        <div className="pt-2 border-t border-ink/10">
                          <div className="font-mono text-[11px] text-ink/60 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                            <Sparkles size={9} /> Smart Resume Tailoring
                          </div>
                          {tailorSuggestions[job.url || job.title] ? (() => {
                            const s = tailorSuggestions[job.url || job.title] as Record<string, unknown>
                            return (
                              <div className="space-y-2.5">
                                {!!s.summary_tweak && (
                                  <div>
                                    <div className="font-mono text-[10px] text-accent/70 uppercase mb-1">Summary Tweak</div>
                                    <p className="font-body text-xs text-ink/85 bg-accent/5 border border-accent/15 rounded-lg p-2">{String(s.summary_tweak)}</p>
                                  </div>
                                )}
                                {(s.skills_to_highlight as string[])?.length > 0 && (
                                  <div>
                                    <div className="font-mono text-[10px] text-green-400/70 uppercase mb-1">Push to Top of Skills</div>
                                    <div className="flex flex-wrap gap-1">
                                      {(s.skills_to_highlight as string[]).map((sk, si) => (
                                        <span key={si} className="font-mono text-[11px] px-2 py-0.5 rounded border border-green-500/25 bg-green-500/8 text-green-400">{sk}</span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {(s.keywords_to_add as string[])?.length > 0 && (
                                  <div>
                                    <div className="font-mono text-[10px] text-yellow-400/70 uppercase mb-1">ATS Keywords to Add</div>
                                    <div className="flex flex-wrap gap-1">
                                      {(s.keywords_to_add as string[]).map((kw, ki) => (
                                        <span key={ki} className="font-mono text-[11px] px-2 py-0.5 rounded border border-yellow-500/25 bg-yellow-500/8 text-yellow-400">{kw}</span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {(s.bullet_suggestions as string[])?.length > 0 && (
                                  <div>
                                    <div className="font-mono text-[10px] text-inkMuted/70 uppercase mb-1">Bullet Point Rewrites</div>
                                    <ul className="space-y-1">
                                      {(s.bullet_suggestions as string[]).map((b, bi) => (
                                        <li key={bi} className="font-body text-xs text-ink/80 bg-ink/4 border border-ink/10 rounded p-2">• {b}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                                {!!s.cover_letter_angle && (
                                  <div>
                                    <div className="font-mono text-[10px] text-blue-400/70 uppercase mb-1">Cover Letter Angle</div>
                                    <p className="font-body text-xs text-ink/85 bg-blue-500/5 border border-blue-500/15 rounded-lg p-2">{String(s.cover_letter_angle)}</p>
                                  </div>
                                )}
                              </div>
                            )
                          })() : (
                            <div>
                              {tailorError[job.url || job.title] && (
                                <p className="font-mono text-xs text-red-400 mb-2 flex items-center gap-1"><AlertCircle size={9} /> {tailorError[job.url || job.title]}</p>
                              )}
                              <button
                                onClick={() => handleGenerateTailor(job)}
                                disabled={generatingTailor === (job.url || job.title) || !profile}
                                className="flex items-center gap-1.5 font-mono text-xs uppercase px-3 py-2 rounded-lg border border-accent/30 bg-accent/8 text-accent hover:bg-accent/15 transition-all disabled:opacity-40"
                              >
                                {generatingTailor === (job.url || job.title)
                                  ? <><Loader2 size={10} className="animate-spin" /> Analyzing with Gemini...</>
                                  : <><Sparkles size={10} /> Tailor My Resume</>
                                }
                              </button>
                              {!profile && <p className="font-mono text-[11px] text-inkMuted/40 mt-1">Set up profile first</p>}
                            </div>
                          )}
                        </div>

                        {/* Cover Letter */}
                        <div className="pt-2 border-t border-ink/10">
                          <div className="font-mono text-[11px] text-ink/60 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                            <FileText size={9} /> Cover Letter
                          </div>

                          {coverLetters[job.url] ? (
                            <div>
                              <textarea
                                readOnly
                                value={coverLetters[job.url]}
                                className="w-full bg-white border border-ink/15 rounded-lg p-3 font-body text-xs text-ink leading-relaxed resize-none h-40 focus:outline-none"
                              />
                              <div className="flex gap-2 mt-2">
                                <button
                                  onClick={() => handleCopyCL(job.url, coverLetters[job.url])}
                                  className="flex items-center gap-1.5 font-mono text-xs uppercase px-3 py-1.5 rounded-lg border border-ink/15 text-inkMuted/70 hover:border-accent/40 hover:text-accent transition-all"
                                >
                                  {copiedCL === job.url
                                    ? <><Check size={10} className="text-green-400" /> Copied!</>
                                    : <><Copy size={10} /> Copy</>
                                  }
                                </button>
                                <button
                                  onClick={() => handleGenerateCL(job)}
                                  disabled={generatingCL === job.url}
                                  className="font-mono text-xs uppercase px-3 py-1.5 rounded-lg border border-ink/10 text-inkMuted/40 hover:text-ink/50 transition-all disabled:opacity-40"
                                >
                                  Regenerate
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div>
                              {clError[job.url] && (
                                <p className="font-mono text-xs text-red-400 mb-2 flex items-center gap-1">
                                  <AlertCircle size={10} /> {clError[job.url]}
                                </p>
                              )}
                              <button
                                onClick={() => handleGenerateCL(job)}
                                disabled={generatingCL === job.url || !profile}
                                className="flex items-center gap-1.5 font-mono text-xs uppercase px-3 py-2 rounded-lg border border-accent/30 bg-accent/8 text-accent hover:bg-accent/15 transition-all disabled:opacity-40"
                              >
                                {generatingCL === job.url
                                  ? <><Loader2 size={10} className="animate-spin" /> Generating with Gemini...</>
                                  : <><FileText size={10} /> Generate Cover Letter</>
                                }
                              </button>
                              {!profile && (
                                <p className="font-mono text-[11px] text-inkMuted/40 mt-1">Set up your profile to generate cover letters</p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {filteredJobs.length === 0 && (
              <div className="text-center py-12 border border-dashed border-ink/15 rounded-xl">
                <p className="font-mono text-xs text-inkMuted/50 uppercase tracking-widest">
                  No {filter} results
                </p>
              </div>
            )}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-6 border border-red-500/30 bg-red-500/5 rounded-xl p-6 flex flex-col items-center gap-4 max-w-md mx-auto">
            <AlertCircle className="text-red-400" size={32} />
            <div className="text-center">
              <div className="font-display font-700 text-red-400 uppercase mb-2">Operation Halted</div>
              <div className="font-body text-sm text-ink/75 mb-4">{error}</div>
              <Button variant="outline" onClick={handleReset} className="border-red-500/20 text-red-500/60 hover:bg-red-500/10">
                Dismiss & Restart
              </Button>
            </div>
          </div>
        )}

      </div>

      {/* Floating multi-select apply bar */}
      {selectedJobs.size > 0 && (
        <div className="fixed bottom-6 left-0 right-0 flex justify-center z-40 pointer-events-none">
          <div className="flex items-center gap-3 px-5 py-3 bg-ink rounded-full shadow-2xl border border-ink/10 pointer-events-auto">
            <span className="font-mono text-xs text-inkMuted">{selectedJobs.size} job{selectedJobs.size !== 1 ? "s" : ""} selected</span>
            <Button
              onClick={() => setApplyModal(true)}
              className="h-8 text-xs font-mono uppercase bg-accent hover:bg-accentDark px-4"
            >
              Apply to Selected ({selectedJobs.size})
            </Button>
            <button
              onClick={() => setSelectedJobs(new Set())}
              className="text-inkMuted/70 hover:text-ink transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Apply confirmation modal */}
      {applyModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-ink/15 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="font-display font-700 text-sm uppercase tracking-wide text-ink mb-1">
              Open {selectedList.length} Application{selectedList.length !== 1 ? "s" : ""}
            </h3>
            <p className="font-body text-xs text-inkMuted mb-4">
              Each job opens in a new tab. Apply manually — all will be logged in your history.
            </p>
            <div className="space-y-1.5 mb-5 max-h-40 overflow-y-auto">
              {selectedList.map((job, i) => (
                <div key={i} className="flex items-center gap-2 py-0.5">
                  <ScoreBadge score={job.score} verdict={job.verdict} />
                  <span className="font-body text-xs text-inkMuted truncate">{job.title} · {job.company}</span>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 h-10 text-xs font-display uppercase border-ink/15 text-inkMuted/70"
                onClick={() => setApplyModal(false)}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 h-10 text-xs font-display uppercase bg-accent hover:bg-accentDark"
                onClick={handleConfirmApply}
              >
                Open All & Log
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Dashboard
