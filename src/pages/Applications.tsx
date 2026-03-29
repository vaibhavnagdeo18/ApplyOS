import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Navbar } from "@/components/sections/Navbar"
import { Button } from "@/components/ui/button"
import { Trash2, ExternalLink, RotateCcw, Bookmark, CheckCircle2 } from "lucide-react"
import { loadLog, clearLog, removeEntry, type LogEntry } from "@/utils/applicationLog"

type StatusFilter = "all" | "saved" | "applied"

const VERDICT_COLORS: Record<string, string> = {
  apply: "text-green-700 border-green-500/40 bg-green-500/10",
  flag: "text-yellow-700 border-yellow-500/40 bg-yellow-500/10",
  skip: "text-red-600 border-red-500/30 bg-red-500/10",
}

export function Applications() {
  const navigate = useNavigate()
  const [entries, setEntries] = useState<LogEntry[]>([])
  const [filter, setFilter] = useState<StatusFilter>("all")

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

  const filtered = filter === "all" ? entries : entries.filter(e => e.status === filter)
  const counts = {
    all: entries.length,
    saved: entries.filter(e => e.status === "saved").length,
    applied: entries.filter(e => e.status === "applied").length,
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <div className="max-w-5xl mx-auto px-6 pt-24 pb-16">

        {/* Header */}
        <div className="mb-8 flex items-start justify-between">
          <div>
            <div className="font-mono text-xs text-accent uppercase tracking-widest mb-2">
              // Application History
            </div>
            <h1 className="font-display font-900 text-4xl uppercase text-ink mb-1">
              Applications
            </h1>
            <p className="font-body text-sm text-ink">
              {entries.length} total · {counts.applied} applied · {counts.saved} saved
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/dashboard")}
              className="h-8 border-ink/30 text-ink hover:border-ink/60"
            >
              <RotateCcw size={12} className="mr-1.5" /> New Search
            </Button>
            {entries.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleClear}
                className="h-8 border-red-400/40 text-red-600 hover:bg-red-500/10 hover:border-red-500/50"
              >
                <Trash2 size={12} className="mr-1.5" /> Clear All
              </Button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 mb-6">
          {(["all", "saved", "applied"] as StatusFilter[]).map(v => (
            <button
              key={v}
              onClick={() => setFilter(v)}
              className={`font-mono text-xs uppercase tracking-widest px-3 py-1.5 rounded-lg border transition-all ${
                filter === v
                  ? v === "applied"
                    ? "border-green-500/60 bg-green-500/15 text-green-700"
                    : v === "saved"
                    ? "border-accent/60 bg-accent/15 text-accent"
                    : "border-ink/30 bg-ink/10 text-ink"
                  : "border-ink/15 text-ink/60 hover:border-ink/30 hover:text-ink"
              }`}
            >
              {v} ({counts[v]})
            </button>
          ))}
        </div>

        {/* Empty State */}
        {filtered.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-ink/20 rounded-2xl bg-surface/50">
            <Bookmark size={32} className="mx-auto mb-4 text-ink/25" />
            <p className="font-mono text-xs text-ink/50 uppercase tracking-widest mb-2">
              No {filter === "all" ? "" : filter} entries yet
            </p>
            <p className="font-body text-sm text-ink mb-6">
              Save or apply to jobs from the Dashboard to track them here.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/dashboard")}
              className="border-ink/30 text-ink hover:border-ink/60"
            >
              Go to Dashboard
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((entry, i) => (
              <div
                key={i}
                className="border border-ink/15 bg-surface rounded-xl p-4 flex items-center gap-4 group hover:border-ink/30 hover:shadow-sm transition-all"
              >
                {/* Status icon */}
                <div className="flex-shrink-0">
                  {entry.status === "applied"
                    ? <CheckCircle2 size={16} className="text-green-600" />
                    : <Bookmark size={16} className="text-accent" fill="currentColor" />
                  }
                </div>

                {/* Main info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className={`font-mono text-[11px] uppercase px-2 py-0.5 rounded border ${
                      entry.status === "applied"
                        ? "border-green-500/40 bg-green-500/10 text-green-700"
                        : "border-accent/40 bg-accent/10 text-accent"
                    }`}>
                      {entry.status}
                    </span>
                    {entry.score > 0 && (
                      <span className={`font-mono text-[11px] px-2 py-0.5 rounded-full border ${VERDICT_COLORS[entry.verdict] || ""}`}>
                        {entry.score}% fit
                      </span>
                    )}
                    {entry.platform && (
                      <span className="font-mono text-[11px] text-ink/60 uppercase">{entry.platform}</span>
                    )}
                    <span className="font-mono text-[11px] text-ink/60">
                      {new Date(entry.timestamp).toLocaleDateString("en-IN", {
                        day: "numeric", month: "short", year: "numeric",
                      })}
                    </span>
                  </div>
                  <h3 className="font-display font-800 text-sm uppercase text-ink truncate">
                    {entry.title}
                  </h3>
                  <p className="font-body text-xs text-ink truncate">
                    {entry.company}{entry.location ? ` · ${entry.location}` : ""}{entry.salary ? ` · ${entry.salary}` : ""}
                  </p>
                  {entry.reason && (
                    <p className="font-mono text-xs text-ink/60 italic mt-0.5 truncate">↳ {entry.reason}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex-shrink-0 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleRemove(entry.url)}
                    className="p-1.5 rounded-lg text-ink/40 hover:text-red-600 hover:bg-red-500/10 transition-colors"
                    title="Remove from history"
                  >
                    <Trash2 size={12} />
                  </button>
                  {entry.url && (
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 font-mono text-xs uppercase px-3 py-1.5 rounded-lg border border-ink/20 text-ink hover:border-ink/40 transition-all"
                    >
                      Open <ExternalLink size={9} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default Applications
