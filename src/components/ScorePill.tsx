import { cn } from "@/lib/utils"

interface ScorePillProps {
  score: number
  verdict: "apply" | "flag" | "skip" | string
  showLabel?: boolean
  className?: string
}

const THRESHOLDS = { high: 70, medium: 50 }

function getLevel(score: number): "high" | "medium" | "low" {
  if (score >= THRESHOLDS.high) return "high"
  if (score >= THRESHOLDS.medium) return "medium"
  return "low"
}

const LEVEL_STYLES = {
  high:   "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30",
  medium: "bg-amber-500/15 text-amber-500 border border-amber-500/30",
  low:    "bg-rose-500/15 text-rose-500 border border-rose-500/30",
}

const DOT_COLOR = {
  high:   "bg-emerald-500",
  medium: "bg-amber-500",
  low:    "bg-rose-500",
}

const LEVEL_LABELS = {
  high:   "Strong Match",
  medium: "Partial Match",
  low:    "Poor Match",
}

export function ScorePill({ score, verdict, showLabel = true, className }: ScorePillProps) {
  const level = getLevel(score)
  const styles = LEVEL_STYLES[level]
  const label  = LEVEL_LABELS[level]

  return (
    <span className={cn("inline-flex items-center gap-2 px-3 py-1 rounded-full font-mono text-xs", styles, className)}>
      <span className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", DOT_COLOR[level])} />
      <span className="font-semibold">{score}</span>
      {showLabel && <span className="opacity-80">{label}</span>}
    </span>
  )
}

// Compact version for job list rows
export function ScoreBadge({ score, verdict }: { score: number; verdict: string }) {
  const level = getLevel(score)
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-mono text-xs font-medium", LEVEL_STYLES[level])}>
      <span className={cn("w-1 h-1 rounded-full flex-shrink-0", DOT_COLOR[level])} />
      {score}
    </span>
  )
}
