import { useState } from "react"
import { ExternalLink, ChevronDown, ChevronUp, Bookmark, Copy, Check, Loader2, FileText, Mail, Zap, Pencil } from "lucide-react"

export interface JobListing {
  title: string
  company: string
  location: string
  salary: string
  url: string
  description: string
  tags: string[]
  score: number
  reason: string
  verdict: "apply" | "flag" | "skip" | string
  missing_skills: string[]
  matching_skills: string[]
  urgency_signals?: string[]
  score_breakdown?: { skill_match?: number; llm_semantic?: number; preference_boost?: number }
  applied?: boolean
  applied_at?: string
  platform?: string
  cover_letter_preview?: string
  error_reason?: string
}

interface JobCardProps {
  job: JobListing
  index: number
  isSaved: boolean
  isExpanded: boolean
  onToggleExpand: () => void
  onToggleSave: (job: JobListing) => void
  onApply: (job: JobListing) => void | Promise<void>
  onGenerateCL?: (job: JobListing) => void
  onGenerateOutreach?: (job: JobListing) => void
  onGenerateTailor?: (job: JobListing) => void
  onEditCL?: (job: JobListing) => void
  coverLetter?: string
  generatingCL?: boolean
  outreachMessages?: { short: string; full: string }
  generatingOutreach?: boolean
  tailorSuggestions?: Record<string, unknown>
  generatingTailor?: boolean
  platform?: string
}

// Step 10 — left accent border by verdict
const VERDICT_LEFT_BORDER: Record<string, string> = {
  apply: "border-l-[3px] border-l-emerald-500/60",
  flag:  "border-l-[3px] border-l-amber-500/60",
  skip:  "border-l-[3px] border-l-transparent opacity-70",
}

// Step 3 — distinct bar colors per score dimension
const BAR_COLORS: Record<string, string> = {
  skill_match:       "bg-blue-500",
  llm_semantic:      "bg-purple-500",
  preference_boost:  "bg-amber-500",
}

// ── Match Gauge — circular SVG score ring ────────────────────────────────────
const VERDICT_RING: Record<string, string> = {
  apply: "#10b981",
  flag:  "#f59e0b",
  skip:  "#71717a",
}

function MatchGauge({ score, verdict }: { score: number; verdict: string }) {
  const r   = 18
  const circ = 2 * Math.PI * r
  const fill = circ - (circ * Math.max(0, Math.min(100, score))) / 100
  const color = VERDICT_RING[verdict] ?? "#71717a"
  return (
    <div className="relative flex-shrink-0 flex items-center justify-center" style={{ width: 48, height: 48 }}>
      <svg width="48" height="48" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="24" cy="24" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="3.5" />
        <circle
          cx="24" cy="24" r={r} fill="none"
          stroke={color} strokeWidth="3.5"
          strokeDasharray={circ}
          strokeDashoffset={fill}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono font-bold text-xs text-ink leading-none">{score}</span>
        <span className="font-mono text-[8px] text-inkMuted/40 leading-none mt-0.5">%</span>
      </div>
    </div>
  )
}

// ── Skills Ratio — compact match bar ─────────────────────────────────────────
function SkillsRatio({ matching, missing }: { matching: string[]; missing: string[] }) {
  const total   = (matching?.length ?? 0) + (missing?.length ?? 0)
  const matched = matching?.length ?? 0
  if (total === 0) return null
  const pct = Math.round((matched / total) * 100)
  return (
    <div className="mt-2.5 space-y-1">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[9px] text-inkMuted/40 uppercase tracking-widest">Skills match</span>
        <span className="font-mono text-[9px] text-inkMuted/60">
          <span className="text-emerald-500">{matched}</span>
          <span className="text-inkMuted/30"> / {total}</span>
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-ink/10 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${pct}%`,
            background: pct >= 70 ? "#10b981" : pct >= 40 ? "#f59e0b" : "#f43f5e",
          }}
        />
      </div>
      <div className="flex flex-wrap gap-1 mt-1">
        {matching?.slice(0, 4).map(s => (
          <span key={s} className="px-1.5 py-0.5 bg-emerald-500/12 text-emerald-500 text-[9px] font-mono rounded border border-emerald-500/25">
            ✓ {s}
          </span>
        ))}
        {missing?.slice(0, 2).map(s => (
          <span key={s} className="px-1.5 py-0.5 bg-rose-500/12 text-rose-500 text-[9px] font-mono rounded border border-rose-500/25">
            ✗ {s}
          </span>
        ))}
        {(matching?.length > 4 || missing?.length > 2) && (
          <span className="px-1.5 py-0.5 text-inkMuted/30 text-[9px] font-mono">
            +{Math.max(0, (matching?.length ?? 0) - 4) + Math.max(0, (missing?.length ?? 0) - 2)} more
          </span>
        )}
      </div>
    </div>
  )
}

export function JobCard({
  job, index, isSaved, isExpanded,
  onToggleExpand, onToggleSave, onApply,
  onGenerateCL, onGenerateOutreach, onGenerateTailor, onEditCL,
  coverLetter, generatingCL,
  outreachMessages, generatingOutreach,
  tailorSuggestions, generatingTailor,
  platform,
}: JobCardProps) {
  const [copiedCL, setCopiedCL] = useState(false)
  const [copiedOutreach, setCopiedOutreach] = useState<"short" | "full" | null>(null)
  const [isApplying, setIsApplying] = useState(false)

  const handleApplyClick = () => {
    setIsApplying(true)
    onApply(job)
    // Momentary feedback, then revert
    setTimeout(() => {
      setIsApplying(false)
    }, 1500)
  }

  const copy = (text: string, which: "cl" | "outreach_short" | "outreach_full") => {
    navigator.clipboard.writeText(text).then(() => {
      if (which === "cl") {
        setCopiedCL(true)
        setTimeout(() => setCopiedCL(false), 2000)
      } else {
        setCopiedOutreach(which === "outreach_short" ? "short" : "full")
        setTimeout(() => setCopiedOutreach(null), 2000)
      }
    })
  }

  const leftBorder = VERDICT_LEFT_BORDER[job.verdict] || VERDICT_LEFT_BORDER.skip

  return (
    <div className={`bg-surface border border-ink/10 rounded-xl transition-all overflow-hidden ${leftBorder}`}>
      {/* Main row */}
      <div className="p-4 flex items-start gap-3">
        {/* Index */}
        <span className="font-mono text-xs text-inkMuted/30 w-5 flex-shrink-0 mt-0.5">{index + 1}</span>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display font-600 text-sm text-ink truncate">{job.title}</h3>
                {job.platform && (
                  <span className="font-mono text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded bg-ink/8 text-inkMuted/50 border border-ink/10 flex-shrink-0">
                    {job.platform}
                  </span>
                )}
              </div>
              <p className="font-mono text-xs text-inkMuted/60 mt-0.5">
                {job.company}
                {job.location && <> · <span>{job.location}</span></>}
                {job.salary && (
                  <> · <span className="text-emerald-500/80 font-medium">{job.salary}</span></>
                )}
              </p>
            </div>

            {/* Match gauge — circular score ring */}
            <MatchGauge score={job.score} verdict={job.verdict} />
          </div>

          {/* Skills ratio bar */}
          {(job.matching_skills?.length > 0 || job.missing_skills?.length > 0) && (
            <SkillsRatio matching={job.matching_skills} missing={job.missing_skills} />
          )}

          {/* Score reason */}
          {job.reason && (
            <p className="font-body text-xs text-inkMuted/70 mt-2 leading-relaxed line-clamp-2">
              {job.reason}
            </p>
          )}

          {/* Cover letter preview */}
          {job.cover_letter_preview && (
            <p className="font-mono text-[10px] text-inkMuted/50 mt-2 italic truncate">
              "{job.cover_letter_preview.slice(0, 80)}{job.cover_letter_preview.length > 80 ? "…" : ""}"
            </p>
          )}

          {/* Error reason */}
          {job.error_reason && (
            <p className="font-mono text-[10px] text-rose-400/70 mt-2 p-2 bg-rose-500/5 rounded border border-rose-500/15">
              ⚠ {job.error_reason}
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => onToggleSave(job)}
            className={`p-1.5 rounded-lg transition-colors ${isSaved
              ? "text-accent bg-accent/10"
              : "text-inkMuted/40 hover:text-inkMuted hover:bg-ink/5"}`}
            title={isSaved ? "Unsave" : "Save"}
          >
            <Bookmark size={13} />
          </button>
          {/* Apply — always orange */}
          <button
            onClick={handleApplyClick}
            disabled={isApplying}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent/10 text-accent text-xs font-mono border border-accent/20 hover:bg-accent hover:text-white transition-colors disabled:opacity-50"
          >
            {isApplying ? <Loader2 size={10} className="animate-spin" /> : <ExternalLink size={10} />}
            {isApplying ? "Opening extension..." : "Apply"}
          </button>
          <button
            onClick={onToggleExpand}
            className="p-1.5 rounded-lg text-inkMuted/40 hover:text-inkMuted hover:bg-ink/5 transition-colors"
          >
            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {/* Expanded details */}
      {isExpanded && (
        <div className="border-t border-ink/8 p-4 space-y-4">
          {/* Description */}
          {job.description && (
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-1">Description</h4>
              <p className="text-sm text-inkMuted/80 leading-relaxed">{job.description}</p>
            </div>
          )}

          {/* Tags */}
          {job.tags?.length > 0 && (
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-2">Required Skills</h4>
              <div className="flex flex-wrap gap-1">
                {job.tags.map(t => (
                  <span key={t} className="px-2 py-0.5 bg-ink/8 text-inkMuted/70 text-[10px] font-mono rounded">{t}</span>
                ))}
              </div>
            </div>
          )}

          {/* Step 3 — score breakdown with 8px bars + distinct colors */}
          {job.score_breakdown && Object.keys(job.score_breakdown).length > 0 && (
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-2">Score Breakdown</h4>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: "skill_match",      label: "Skill Match",  max: 50 },
                  { key: "llm_semantic",     label: "AI Semantic",  max: 50 },
                  { key: "preference_boost", label: "Preference",   max: 10 },
                ].map(({ key, label, max }) => {
                  const val = (job.score_breakdown as Record<string, number>)[key] ?? 0
                  const pct = Math.max(0, Math.min(100, (val / max) * 100))
                  return (
                    <div key={key} className="bg-bg rounded-lg p-2 border border-ink/8">
                      <p className="font-mono text-[9px] text-inkMuted/50 uppercase tracking-wider">{label}</p>
                      <p className="font-mono text-sm font-semibold text-ink mt-0.5">{val}<span className="text-[9px] text-inkMuted/40">/{max}</span></p>
                      <div className="mt-1.5 h-2 bg-ink/10 rounded-[99px] overflow-hidden">
                        <div
                          className={`h-full rounded-[99px] transition-all ${BAR_COLORS[key] ?? "bg-accent/50"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Step 7 — action buttons with distinct hover tints */}
          <div className="flex flex-wrap gap-2">
            {onGenerateCL && (
              <button
                onClick={() => onGenerateCL(job)}
                disabled={!!generatingCL}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ink/8 text-inkMuted text-xs font-mono border border-ink/10 hover:bg-blue-500/10 hover:text-blue-400 hover:border-blue-500/25 transition-colors disabled:opacity-50"
              >
                {generatingCL ? <Loader2 size={10} className="animate-spin" /> : <FileText size={10} />}
                Cover Letter
              </button>
            )}
            {onGenerateOutreach && (
              <button
                onClick={() => onGenerateOutreach(job)}
                disabled={!!generatingOutreach}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ink/8 text-inkMuted text-xs font-mono border border-ink/10 hover:bg-indigo-500/10 hover:text-indigo-400 hover:border-indigo-500/25 transition-colors disabled:opacity-50"
              >
                {generatingOutreach ? <Loader2 size={10} className="animate-spin" /> : <Mail size={10} />}
                Outreach
              </button>
            )}
            {onGenerateTailor && (
              <button
                onClick={() => onGenerateTailor(job)}
                disabled={!!generatingTailor}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ink/8 text-inkMuted text-xs font-mono border border-ink/10 hover:bg-purple-500/10 hover:text-purple-400 hover:border-purple-500/25 transition-colors disabled:opacity-50"
              >
                {generatingTailor ? <Loader2 size={10} className="animate-spin" /> : <Zap size={10} />}
                Tailor Resume
              </button>
            )}
          </div>

          {/* Cover letter output */}
          {coverLetter && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50">Cover Letter</h4>
                <div className="flex items-center gap-2">
                  {onEditCL && (
                    <button
                      onClick={() => onEditCL(job)}
                      className="flex items-center gap-1 font-mono text-[10px] text-inkMuted/50 hover:text-accent transition-colors"
                    >
                      <Pencil size={10} />
                      Edit
                    </button>
                  )}
                  <button
                    onClick={() => copy(coverLetter, "cl")}
                    className="flex items-center gap-1 font-mono text-[10px] text-inkMuted/50 hover:text-accent transition-colors"
                  >
                    {copiedCL ? <Check size={10} /> : <Copy size={10} />}
                    {copiedCL ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
              <pre className="font-body text-xs text-inkMuted/80 bg-bg rounded-lg p-3 border border-ink/8 whitespace-pre-wrap leading-relaxed">
                {coverLetter}
              </pre>
            </div>
          )}

          {/* Recruiter outreach */}
          {outreachMessages && (
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-2">Recruiter Outreach</h4>
              {outreachMessages.short && (
                <div className="mb-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-[9px] text-inkMuted/40">SHORT (connection note, 300 chars)</span>
                    <button onClick={() => copy(outreachMessages.short, "outreach_short")} className="font-mono text-[9px] text-inkMuted/40 hover:text-accent flex items-center gap-1">
                      {copiedOutreach === "short" ? <Check size={9} /> : <Copy size={9} />} Copy
                    </button>
                  </div>
                  <p className="text-xs text-inkMuted/80 bg-bg rounded p-2 border border-ink/8">{outreachMessages.short}</p>
                </div>
              )}
              {outreachMessages.full && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-[9px] text-inkMuted/40">FULL (InMail, 600 chars)</span>
                    <button onClick={() => copy(outreachMessages.full, "outreach_full")} className="font-mono text-[9px] text-inkMuted/40 hover:text-accent flex items-center gap-1">
                      {copiedOutreach === "full" ? <Check size={9} /> : <Copy size={9} />} Copy
                    </button>
                  </div>
                  <p className="text-xs text-inkMuted/80 bg-bg rounded p-2 border border-ink/8">{outreachMessages.full}</p>
                </div>
              )}
            </div>
          )}

          {/* Resume tailor suggestions */}
          {tailorSuggestions && (
            <div>
              <h4 className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-2">Resume Tailoring</h4>
              {(tailorSuggestions.keywords_to_add as string[] | undefined)?.length ? (
                <div className="mb-2">
                  <p className="font-mono text-[9px] text-inkMuted/50 mb-1">Keywords to add:</p>
                  <div className="flex flex-wrap gap-1">
                    {(tailorSuggestions.keywords_to_add as string[]).map((k: string) => (
                      <span key={k} className="px-1.5 py-0.5 bg-accent/10 text-accent text-[10px] font-mono rounded">{k}</span>
                    ))}
                  </div>
                </div>
              ) : null}
              {!!tailorSuggestions.summary_tweak && (
                <p className="text-xs text-inkMuted/80 bg-bg rounded p-2 border border-ink/8">{tailorSuggestions.summary_tweak as string}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
