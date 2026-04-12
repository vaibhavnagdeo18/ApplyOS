import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { Navbar } from "@/components/sections/Navbar"
import { Button } from "@/components/ui/button"
import { Trash2, ExternalLink, RotateCcw, Bookmark, CheckCircle2, Check, X, Share2, Download, Loader2, LayoutList, Kanban } from "lucide-react"
import { loadLog, clearLog, removeEntry, logEntry, type LogEntry } from "@/utils/applicationLog"
import { getAuthHeaders } from "@/utils/firebase"
import html2canvas from "html2canvas"

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:8000"

type StatusFilter = "all" | "saved" | "applied"
type ViewMode = "list" | "kanban"

const VERDICT_COLORS: Record<string, string> = {
  apply: "text-green-700 border-green-500/40 bg-green-500/10",
  flag:  "text-yellow-700 border-yellow-500/40 bg-yellow-500/10",
  skip:  "text-red-600 border-red-500/30 bg-red-500/10",
}

const OUTCOME_STYLES: Record<string, { label: string; cls: string }> = {
  interview:   { label: "🎉 Interview",   cls: "bg-green-500/15 text-green-400 border-green-500/30" },
  offer:       { label: "🏆 Offer",       cls: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  rejected:    { label: "✗ Rejected",     cls: "bg-red-500/10 text-red-400 border-red-500/20" },
  ghosted:     { label: "👻 Ghosted",     cls: "bg-inkMuted/10 text-inkMuted/60 border-ink/15" },
  no_response: { label: "⏳ No Response", cls: "bg-yellow-500/10 text-yellow-400/80 border-yellow-500/20" },
}

// ── Kanban Board ──────────────────────────────────────────────────────────────

type KanbanColumn = {
  id: string
  label: string
  color: string
  bg: string
  border: string
  entries: LogEntry[]
}

function getKanbanColumns(entries: LogEntry[]): KanbanColumn[] {
  return [
    {
      id: "saved",
      label: "Saved",
      color: "#FF5A1F",
      bg: "rgba(255,90,31,0.05)",
      border: "rgba(255,90,31,0.2)",
      entries: entries.filter(e => e.status === "saved"),
    },
    {
      id: "applied",
      label: "Applied",
      color: "#60a5fa",
      bg: "rgba(96,165,250,0.05)",
      border: "rgba(96,165,250,0.2)",
      entries: entries.filter(e => e.status === "applied" && !e.outcome),
    },
    {
      id: "interview",
      label: "Interview",
      color: "#34d399",
      bg: "rgba(52,211,153,0.05)",
      border: "rgba(52,211,153,0.2)",
      entries: entries.filter(e => e.outcome === "interview"),
    },
    {
      id: "offer",
      label: "Offer",
      color: "#fbbf24",
      bg: "rgba(251,191,36,0.05)",
      border: "rgba(251,191,36,0.2)",
      entries: entries.filter(e => e.outcome === "offer"),
    },
    {
      id: "rejected",
      label: "Rejected",
      color: "#f87171",
      bg: "rgba(248,113,113,0.05)",
      border: "rgba(248,113,113,0.2)",
      entries: entries.filter(e => e.outcome === "rejected" || e.outcome === "ghosted"),
    },
  ]
}

// Map a kanban column drop target → the outcome/status to set
function columnToOutcome(columnId: string): { status?: LogEntry["status"]; outcome?: LogEntry["outcome"] } {
  switch (columnId) {
    case "saved":     return { status: "saved",   outcome: undefined }
    case "applied":   return { status: "applied", outcome: undefined }
    case "interview": return { status: "applied", outcome: "interview" }
    case "offer":     return { status: "applied", outcome: "offer" }
    case "rejected":  return { status: "applied", outcome: "rejected" }
    default:          return {}
  }
}

function KanbanCard({ entry, onDragStart }: { entry: LogEntry; onDragStart: (e: React.DragEvent, url: string) => void }) {
  const outcome = entry.outcome ? OUTCOME_STYLES[entry.outcome] : null
  return (
    <div
      draggable
      onDragStart={e => onDragStart(e, entry.url)}
      className="rounded-xl p-3 cursor-grab active:cursor-grabbing select-none transition-all hover:scale-[1.01]"
      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}
    >
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold text-white/90 truncate">{entry.title}</p>
          <p className="font-mono text-[10px] text-white/40 truncate">{entry.company}</p>
        </div>
        {entry.score > 0 && (
          <span className="flex-shrink-0 font-mono text-[10px] px-1.5 py-0.5 rounded-full"
            style={{ background: "rgba(255,90,31,0.12)", color: "#FF5A1F", border: "1px solid rgba(255,90,31,0.25)" }}>
            {entry.score}%
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        {entry.platform && (
          <span className="font-mono text-[9px] text-white/30 uppercase">{entry.platform}</span>
        )}
        {outcome && (
          <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded border ${outcome.cls}`}>
            {outcome.label}
          </span>
        )}
        {entry.url && (
          <a href={entry.url} target="_blank" rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
            className="ml-auto text-white/20 hover:text-white/60 transition-colors">
            <ExternalLink size={10} />
          </a>
        )}
      </div>
    </div>
  )
}

function KanbanBoard({ entries, onMove }: {
  entries: LogEntry[]
  onMove: (url: string, columnId: string) => void
}) {
  const [draggingUrl, setDraggingUrl] = useState<string | null>(null)
  const [overColumn,  setOverColumn]  = useState<string | null>(null)
  const columns = getKanbanColumns(entries)

  const handleDragStart = (e: React.DragEvent, url: string) => {
    setDraggingUrl(url)
    e.dataTransfer.effectAllowed = "move"
  }
  const handleDragOver = (e: React.DragEvent, colId: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
    setOverColumn(colId)
  }
  const handleDrop = (e: React.DragEvent, colId: string) => {
    e.preventDefault()
    if (draggingUrl) onMove(draggingUrl, colId)
    setDraggingUrl(null)
    setOverColumn(null)
  }
  const handleDragEnd = () => { setDraggingUrl(null); setOverColumn(null) }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4" style={{ minHeight: 500 }}>
      {columns.map(col => (
        <div
          key={col.id}
          onDragOver={e => handleDragOver(e, col.id)}
          onDrop={e => handleDrop(e, col.id)}
          onDragEnd={handleDragEnd}
          className="flex-shrink-0 w-64 rounded-2xl p-3 flex flex-col gap-2 transition-all"
          style={{
            background: overColumn === col.id ? col.bg : "rgba(255,255,255,0.02)",
            border: `1px solid ${overColumn === col.id ? col.border : "rgba(255,255,255,0.07)"}`,
            minHeight: 200,
          }}
        >
          {/* Column header */}
          <div className="flex items-center justify-between mb-1 px-1">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: col.color }} />
              <span className="font-mono text-xs font-semibold uppercase tracking-widest" style={{ color: col.color }}>
                {col.label}
              </span>
            </div>
            <span className="font-mono text-[10px] text-white/30 bg-white/5 px-1.5 py-0.5 rounded-full">
              {col.entries.length}
            </span>
          </div>

          {/* Cards */}
          <div className="flex flex-col gap-2">
            {col.entries.map(entry => (
              <KanbanCard key={entry.url} entry={entry} onDragStart={handleDragStart} />
            ))}
          </div>

          {/* Drop placeholder */}
          {overColumn === col.id && draggingUrl && (
            <div className="rounded-xl p-3 border-2 border-dashed flex items-center justify-center"
              style={{ borderColor: col.border, minHeight: 60 }}>
              <span className="font-mono text-[10px]" style={{ color: col.color }}>Drop here</span>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function OutcomeButtons({ entry, onOutcome }: {
  entry: LogEntry
  onOutcome: (entry: LogEntry, outcome: LogEntry["outcome"]) => void
}) {
  if (entry.status !== "applied") return null
  if (entry.outcome) {
    const s = OUTCOME_STYLES[entry.outcome]
    return (
      <span className={`font-mono text-[10px] px-2 py-0.5 rounded border ${s.cls}`}>
        {s.label}
      </span>
    )
  }
  return (
    <div className="flex items-center gap-1 mt-1.5">
      <span className="font-mono text-[9px] text-inkMuted/40 mr-1 uppercase tracking-widest">Outcome:</span>
      {(["interview", "offer", "rejected", "no_response", "ghosted"] as const).map(o => (
        <button
          key={o}
          onClick={() => onOutcome(entry, o)}
          className={`font-mono text-[9px] px-1.5 py-0.5 rounded border transition-colors ${
            o === "interview"   ? "border-green-500/20 text-green-400/70 hover:bg-green-500/10" :
            o === "offer"       ? "border-amber-500/20 text-amber-400/70 hover:bg-amber-500/10" :
            o === "rejected"    ? "border-red-500/20 text-red-400/60 hover:bg-red-500/8" :
            o === "no_response" ? "border-yellow-500/20 text-yellow-400/60 hover:bg-yellow-500/8" :
                                  "border-ink/15 text-inkMuted/40 hover:bg-ink/8"
          }`}
        >
          {o === "interview" ? "Interview" : o === "offer" ? "🏆 Offer" : o === "rejected" ? "Rejected" : o === "no_response" ? "No Response" : "Ghosted"}
        </button>
      ))}
    </div>
  )
}

// ── Share Card ────────────────────────────────────────────────────────────────

function ShareCard({ entries }: { entries: LogEntry[] }) {
  const [visible, setVisible]     = useState(false)
  const [capturing, setCapturing] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)

  const applied    = entries.filter(e => e.status === "applied")
  const flagged    = entries.filter(e => e.verdict === "flag")
  const thisWeek   = applied.filter(e => Date.now() - new Date(e.timestamp).getTime() < 7 * 864e5)
  const topMatch   = [...entries].sort((a, b) => b.score - a.score)[0]
  const interviews = entries.filter(e => e.outcome === "interview").length

  const shareText = [
    `Applied to ${thisWeek.length} jobs this week with ApplyOS.`,
    interviews > 0 ? `${interviews} interview${interviews > 1 ? "s" : ""}! 🎉` : "",
    topMatch ? `Top match: ${topMatch.company} (${topMatch.score}% fit).` : "",
    "#ApplyOS #JobSearch",
  ].filter(Boolean).join(" ")

  const captureCard = async (): Promise<Blob | null> => {
    if (!cardRef.current) return null
    setCapturing(true)
    try {
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: "#0f1116",
        scale: 2,
        useCORS: true,
        logging: false,
      })
      return new Promise(resolve => canvas.toBlob(b => resolve(b), "image/png"))
    } catch {
      return null
    } finally {
      setCapturing(false)
    }
  }

  const downloadImage = async () => {
    const blob = await captureCard()
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "applyos-weekly-report.png"
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    setDownloaded(true)
    setTimeout(() => setDownloaded(false), 2500)
  }

  // Web Share API with file — works natively on mobile (Instagram, LinkedIn, X, etc.)
  const nativeShare = async () => {
    const blob = await captureCard()
    if (!blob) return
    const file = new File([blob], "applyos-weekly-report.png", { type: "image/png" })
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "My ApplyOS Weekly Report", text: shareText })
        return
      } catch { /* user cancelled — fall through to download */ }
    }
    // Fallback: just download
    downloadImage()
  }

  const canNativeShare = typeof navigator !== "undefined" && "share" in navigator

  return (
    <>
      {/* Trigger button — always in DOM, no conditional root swap */}
      <Button
        variant="outline"
        size="sm"
        onClick={() => setVisible(true)}
        className="h-8 border-accent/30 text-accent hover:bg-accent/10"
      >
        <Share2 size={12} className="mr-1.5" /> Share Report
      </Button>

      {/* Modal — rendered into a portal-like fixed overlay only when visible */}
      {visible && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(8,9,12,0.85)", backdropFilter: "blur(6px)" }}
        >
          <div className="w-full max-w-sm flex flex-col gap-3">

            {/* ── The capture target ── */}
            <div
              ref={cardRef}
              className="rounded-2xl p-6 space-y-4"
              style={{ background: "#0f1116", border: "1px solid rgba(255,255,255,0.1)" }}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-800 text-lg text-ink tracking-tight">
                  Apply<span className="text-accent">OS</span>
                </span>
                <span className="font-mono text-[10px] text-inkMuted/40 uppercase tracking-widest">Weekly Report</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl p-3" style={{ background: "#08090c", border: "1px solid rgba(255,255,255,0.07)" }}>
                  <p className="font-display font-700 text-2xl text-ink">{thisWeek.length}</p>
                  <p className="font-mono text-[10px] text-inkMuted/50 uppercase tracking-wider mt-0.5">Applied this week</p>
                </div>
                <div className="rounded-xl p-3" style={{ background: "#08090c", border: "1px solid rgba(255,255,255,0.07)" }}>
                  <p className="font-display font-700 text-2xl text-yellow-400">{flagged.length}</p>
                  <p className="font-mono text-[10px] text-inkMuted/50 uppercase tracking-wider mt-0.5">Flagged for review</p>
                </div>
                {interviews > 0 && (
                  <div className="rounded-xl p-3" style={{ background: "rgba(34,211,165,0.05)", border: "1px solid rgba(34,211,165,0.2)" }}>
                    <p className="font-display font-700 text-2xl text-green-400">{interviews}</p>
                    <p className="font-mono text-[10px] text-green-400/50 uppercase tracking-wider mt-0.5">Interviews 🎉</p>
                  </div>
                )}
                {topMatch && (
                  <div className="rounded-xl p-3" style={{ background: "rgba(232,112,64,0.05)", border: "1px solid rgba(232,112,64,0.2)" }}>
                    <p className="font-display font-700 text-2xl text-accent">{topMatch.score}%</p>
                    <p className="font-mono text-[10px] text-inkMuted/50 uppercase tracking-wider mt-0.5 truncate">Top: {topMatch.company}</p>
                  </div>
                )}
              </div>

              <p className="font-mono text-[9px] text-inkMuted/30 text-center uppercase tracking-widest">
                applyo.s · autonomous job agent
              </p>
            </div>

            {/* ── Share actions ── */}
            <div className="rounded-2xl p-4 space-y-3" style={{ background: "#0f1116", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="font-mono text-[9px] uppercase tracking-widest text-inkMuted/40 text-center">Share to</p>

              {/* Primary CTA: native share on mobile, download on desktop */}
              <button
                onClick={canNativeShare ? nativeShare : downloadImage}
                disabled={capturing}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-mono text-xs font-600 transition-colors disabled:opacity-50"
                style={{ background: "#E87040", color: "#08090c" }}
              >
                {capturing
                  ? <><Loader2 size={13} className="animate-spin" /> Capturing…</>
                  : canNativeShare
                  ? <><Share2 size={13} /> Share Image (all platforms)</>
                  : downloaded
                  ? <><Check size={13} /> Saved to Downloads</>
                  : <><Download size={13} /> Download PNG</>}
              </button>

              {/* Platform row */}
              <div className="grid grid-cols-3 gap-2">
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1 py-2 rounded-xl border border-ink/15 hover:border-ink/30 hover:bg-ink/5 transition-colors"
                >
                  <span className="font-display font-900 text-base text-ink leading-none">𝕏</span>
                  <span className="font-mono text-[9px] text-inkMuted/50">Twitter / X</span>
                </a>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1 py-2 rounded-xl border border-ink/15 hover:border-green-500/30 hover:bg-green-500/5 transition-colors"
                >
                  <span className="text-base leading-none">💬</span>
                  <span className="font-mono text-[9px] text-inkMuted/50">WhatsApp</span>
                </a>
                <button
                  onClick={downloadImage}
                  disabled={capturing}
                  className="flex flex-col items-center gap-1 py-2 rounded-xl border border-ink/15 hover:border-blue-500/30 hover:bg-blue-500/5 transition-colors disabled:opacity-40"
                >
                  <span className="font-mono font-800 text-sm text-blue-400 leading-none">in</span>
                  <span className="font-mono text-[9px] text-inkMuted/50">LinkedIn</span>
                </button>
              </div>

              <p className="font-mono text-[9px] text-inkMuted/30 text-center leading-relaxed">
                LinkedIn / Instagram: tap Download → attach image to your post
              </p>
            </div>

            <button
              onClick={() => setVisible(false)}
              className="flex items-center justify-center gap-1.5 font-mono text-xs text-inkMuted/50 hover:text-inkMuted transition-colors py-1"
            >
              <X size={11} /> Close
            </button>
          </div>
        </div>
      )}
    </>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export function Applications() {
  const navigate = useNavigate()
  const [entries, setEntries] = useState<LogEntry[]>([])
  const [filter,   setFilter]   = useState<StatusFilter>("all")
  const [viewMode, setViewMode] = useState<ViewMode>("list")

  useEffect(() => {
    setEntries(loadLog().slice().reverse()) // newest first
  }, [])

  const handleClear = () => {
    if (window.confirm("Clear all application history? This cannot be undone.")) {
      clearLog()
      setEntries([])
    }
  }

  const handleRemove = (url: string) => {
    removeEntry(url)
    setEntries(prev => prev.filter(e => e.url !== url))
  }

  const handleKanbanMove = (url: string, columnId: string) => {
    const entry = entries.find(e => e.url === url)
    if (!entry) return
    const { status, outcome } = columnToOutcome(columnId)
    const updated: LogEntry = {
      ...entry,
      ...(status  !== undefined ? { status }  : {}),
      ...(outcome !== undefined ? { outcome, outcome_logged_at: new Date().toISOString() } : { outcome: undefined }),
    }
    logEntry(updated)
    setEntries(prev => prev.map(e => e.url === url ? updated : e))
  }

  const handleOutcome = async (entry: LogEntry, outcome: LogEntry["outcome"]) => {
    if (!outcome) return

    // Update local log
    const updated: LogEntry = { ...entry, outcome, outcome_logged_at: new Date().toISOString() }
    logEntry(updated)
    setEntries(prev => prev.map(e => e.url === entry.url ? updated : e))

    // POST to backend
    try {
      await fetch(`${API_BASE}/api/outcomes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
        body: JSON.stringify({
          job_url: entry.url,
          company: entry.company,
          title:   entry.title,
          outcome,
          score:   entry.score,
          days_to_response: entry.outcome_logged_at
            ? Math.floor((Date.now() - new Date(entry.timestamp).getTime()) / 86400000)
            : 0,
        }),
      })
    } catch {
      // Non-fatal — outcome is already saved locally
    }
  }

  const filtered = filter === "all" ? entries : entries.filter(e => e.status === filter)
  const counts = {
    all:     entries.length,
    saved:   entries.filter(e => e.status === "saved").length,
    applied: entries.filter(e => e.status === "applied").length,
  }
  const interviews = entries.filter(e => e.outcome === "interview").length

  return (
    <div className="min-h-screen" style={{ background: "#050505" }}>
      {/* Background glow */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full pointer-events-none blur-[140px] z-0"
        style={{ background: "rgba(255,90,31,0.05)" }} />
      <Navbar />
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-20 sm:pt-24 pb-16">

        {/* Header */}
        <div className="mb-8 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 mb-3">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-white/60">Application History</span>
            </div>
            <h1 className="font-display font-900 text-2xl sm:text-4xl uppercase text-white mb-1">
              Appli<span className="bg-gradient-to-r from-[#FF5A1F] to-[#ffcd75] bg-clip-text text-transparent">cations</span>
            </h1>
            <p className="font-mono text-sm text-white/40">
              {entries.length} total · {counts.applied} applied · {counts.saved} saved
              {interviews > 0 && <> · <span className="text-emerald-400">{interviews} interview{interviews > 1 ? "s" : ""} 🎉</span></>}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap justify-end">
            <ShareCard entries={entries} />
            <button
              onClick={() => navigate("/dashboard")}
              className="h-8 flex items-center gap-1.5 font-mono text-xs text-white/50 hover:text-white/80 rounded-lg px-3 transition-colors"
              style={{ border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)" }}
            >
              <RotateCcw size={12} /> New Search
            </button>
            {entries.length > 0 && (
              <button
                onClick={handleClear}
                className="h-8 flex items-center gap-1.5 font-mono text-xs text-rose-400/70 hover:text-rose-400 rounded-lg px-3 transition-colors"
                style={{ border: "1px solid rgba(239,68,68,0.2)", background: "rgba(239,68,68,0.04)" }}
              >
                <Trash2 size={12} /> Clear All
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs + View Toggle */}
        <div className="flex items-center justify-between gap-2 mb-6 flex-wrap">
          <div className="flex gap-2 flex-wrap">
            {(["all", "saved", "applied"] as StatusFilter[]).map(v => (
              <button
                key={v}
                onClick={() => setFilter(v)}
                className={`font-mono text-xs uppercase tracking-widest px-3 py-1.5 rounded-lg transition-all ${
                  filter === v
                    ? v === "applied" ? "text-emerald-400" : v === "saved" ? "text-[#FF5A1F]" : "text-white/80"
                    : "text-white/30 hover:text-white/60"
                }`}
                style={filter === v ? {
                  background: v === "applied" ? "rgba(52,211,153,0.08)" : v === "saved" ? "rgba(255,90,31,0.08)" : "rgba(255,255,255,0.06)",
                  border: v === "applied" ? "1px solid rgba(52,211,153,0.25)" : v === "saved" ? "1px solid rgba(255,90,31,0.25)" : "1px solid rgba(255,255,255,0.12)",
                } : { border: "1px solid rgba(255,255,255,0.08)" }}
              >
                {v} ({counts[v]})
              </button>
            ))}
          </div>

          {/* View toggle */}
          <div className="flex items-center gap-1 p-1 rounded-lg" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs transition-all ${viewMode === "list" ? "bg-white/10 text-white/90" : "text-white/30 hover:text-white/60"}`}
            >
              <LayoutList size={12} /> List
            </button>
            <button
              onClick={() => setViewMode("kanban")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-xs transition-all ${viewMode === "kanban" ? "bg-white/10 text-white/90" : "text-white/30 hover:text-white/60"}`}
            >
              <Kanban size={12} /> Pipeline
            </button>
          </div>
        </div>

        {/* Kanban Board */}
        {viewMode === "kanban" && (
          <KanbanBoard entries={entries} onMove={handleKanbanMove} />
        )}

        {/* List view */}
        {viewMode === "list" && (filtered.length === 0 ? (
          <div className="text-center py-20 rounded-2xl" style={{ border: "1px dashed rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.02)" }}>
            <Bookmark size={32} className="mx-auto mb-4 text-white/15" />
            <p className="font-mono text-xs text-white/30 uppercase tracking-widest mb-2">
              No {filter === "all" ? "" : filter} entries yet
            </p>
            <p className="font-mono text-sm text-white/20 mb-6">
              Save or apply to jobs from the Dashboard to track them here.
            </p>
            <button
              onClick={() => navigate("/dashboard")}
              className="font-mono text-xs text-[#FF5A1F] rounded-lg px-4 py-2 hover:bg-[#FF5A1F]/10 transition-colors"
              style={{ border: "1px solid rgba(255,90,31,0.3)" }}
            >
              Go to Dashboard
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((entry, i) => (
              <div
                key={i}
                className="rounded-xl p-4 flex items-start gap-4 group transition-all"
                style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", backdropFilter: "blur(10px)" }}
                onMouseEnter={e => (e.currentTarget.style.borderColor = "rgba(255,255,255,0.12)")}
                onMouseLeave={e => (e.currentTarget.style.borderColor = "rgba(255,255,255,0.07)")}
              >
                {/* Status icon */}
                <div className="flex-shrink-0 mt-0.5">
                  {entry.status === "applied"
                    ? <CheckCircle2 size={16} className="text-emerald-400" />
                    : <Bookmark size={16} className="text-[#FF5A1F]" fill="currentColor" />
                  }
                </div>

                {/* Main info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className={`font-mono text-[11px] uppercase px-2 py-0.5 rounded`}
                      style={entry.status === "applied"
                        ? { background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.25)", color: "#34d399" }
                        : { background: "rgba(255,90,31,0.08)", border: "1px solid rgba(255,90,31,0.25)", color: "#FF5A1F" }}>
                      {entry.status}
                    </span>
                    {entry.score > 0 && (
                      <span className={`font-mono text-[11px] px-2 py-0.5 rounded-full border ${VERDICT_COLORS[entry.verdict] || ""}`}>
                        {entry.score}% fit
                      </span>
                    )}
                    {entry.platform && (
                      <span className="font-mono text-[11px] text-white/30 uppercase">{entry.platform}</span>
                    )}
                    <span className="font-mono text-[11px] text-white/30">
                      {new Date(entry.timestamp).toLocaleDateString("en-IN", {
                        day: "numeric", month: "short", year: "numeric",
                      })}
                    </span>
                  </div>
                  <h3 className="font-mono font-bold text-sm uppercase text-white/90 truncate">
                    {entry.title}
                  </h3>
                  <p className="font-mono text-xs text-white/40 truncate">
                    {entry.company}{entry.location ? ` · ${entry.location}` : ""}{entry.salary ? ` · ${entry.salary}` : ""}
                  </p>
                  {entry.reason && (
                    <p className="font-mono text-xs text-white/30 italic mt-0.5 truncate">↳ {entry.reason}</p>
                  )}

                  {/* Outcome logging — only for applied entries */}
                  <OutcomeButtons entry={entry} onOutcome={handleOutcome} />
                </div>

                {/* Actions */}
                <div className="flex-shrink-0 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleRemove(entry.url)}
                    className="p-1.5 rounded-lg text-white/20 hover:text-rose-400 hover:bg-red-500/10 transition-colors"
                    title="Remove from history"
                  >
                    <Trash2 size={12} />
                  </button>
                  {entry.url && (
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 font-mono text-xs uppercase px-3 py-1.5 rounded-lg text-white/50 hover:text-white/80 transition-all"
                      style={{ border: "1px solid rgba(255,255,255,0.1)" }}
                    >
                      Open <ExternalLink size={9} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export default Applications
