import { TrendingUp, Send, AlertTriangle, Clock } from "lucide-react"

interface StatsBarProps {
  appliedTotal: number
  appliedToday: number
  flaggedCount: number
  dailyLimit: number
  lastRunAt?: string
  successRate?: number
}

export function StatsBar({
  appliedTotal,
  appliedToday,
  flaggedCount,
  dailyLimit,
  lastRunAt,
  successRate,
}: StatsBarProps) {
  const todayPct = dailyLimit > 0 ? Math.min(100, Math.round((appliedToday / dailyLimit) * 100)) : 0

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
      {/* Applications sent */}
      <div className="glass-panel rounded-xl p-4 border border-white/5">
        <div className="flex items-center gap-2 mb-2">
          <Send size={13} className="text-[#FF5A1F]/70" />
          <span className="font-mono text-[10px] uppercase tracking-widest text-white/40">Sent</span>
        </div>
        <p className="text-2xl font-bold text-white tracking-tight">{appliedTotal}</p>
        <p className="font-mono text-[10px] text-white/30 mt-0.5">All time</p>
      </div>

      {/* Success rate — orange tint */}
      <div className="rounded-xl p-4 border border-[#FF5A1F]/20 bg-[#FF5A1F]/[0.06]">
        <div className="flex items-center gap-2 mb-2">
          <TrendingUp size={13} className="text-[#FF5A1F]/80" />
          <span className="font-mono text-[10px] uppercase tracking-widest text-white/40">Success Rate</span>
        </div>
        <p className="text-2xl font-bold text-[#FF5A1F] tracking-tight">
          {successRate !== undefined ? `${successRate}%` : "—"}
        </p>
        <p className="font-mono text-[10px] text-white/30 mt-0.5">Applied / total</p>
      </div>

      {/* Today — progress bar */}
      <div className="glass-panel rounded-xl p-4 border border-white/5">
        <div className="flex items-center gap-2 mb-2">
          <Clock size={13} className="text-[#FF5A1F]/70" />
          <span className="font-mono text-[10px] uppercase tracking-widest text-white/40">Today</span>
        </div>
        <p className="text-2xl font-bold text-white tracking-tight">
          {appliedToday}
          <span className="text-sm font-normal text-white/30">/{dailyLimit}</span>
        </p>
        <div className="mt-2 h-1.5 bg-white/5 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${todayPct}%`,
              background: "linear-gradient(90deg, #FF5A1F, #ff8a5c)",
            }}
          />
        </div>
      </div>

      {/* Review — amber when flagged */}
      <div className={`rounded-xl p-4 border ${
        flaggedCount > 0
          ? "bg-amber-500/[0.06] border-amber-500/20"
          : "glass-panel border-white/5"
      }`}>
        <div className="flex items-center gap-2 mb-2">
          <AlertTriangle size={13} className={flaggedCount > 0 ? "text-amber-400/80" : "text-white/25"} />
          <span className="font-mono text-[10px] uppercase tracking-widest text-white/40">Review</span>
        </div>
        <p className={`text-2xl font-bold tracking-tight ${flaggedCount > 0 ? "text-amber-400" : "text-white"}`}>
          {flaggedCount}
        </p>
        <p className="font-mono text-[10px] text-white/30 mt-0.5">
          {flaggedCount > 0 ? "Awaiting review" : "Nothing to review"}
        </p>
      </div>
    </div>
  )
}
