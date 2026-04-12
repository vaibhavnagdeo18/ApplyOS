import { useEffect, useRef } from "react"
import { Loader2, Terminal } from "lucide-react"

export interface ActivityEvent {
  ts: string
  icon: string
  message: string
  detail?: string
}

interface ActivityFeedProps {
  events: ActivityEvent[]
  status: string
  isRunning: boolean
  jobsFound?: number
  jobsScored?: number
  appsSent?: number
  appsFlagged?: number
  appsSkipped?: number
}

function formatTime(iso: string): string {
  if (!iso) return ""
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  } catch {
    return ""
  }
}

export function ActivityFeed({
  events,
  status,
  isRunning,
  jobsFound = 0,
  appsSent = 0,
  appsFlagged = 0,
  appsSkipped = 0,
}: ActivityFeedProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [events.length])

  return (
    <div className="rounded-xl overflow-hidden mb-6 border border-white/[0.06]" style={{ background: "#0d0d0f" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]" style={{ background: "rgba(255,255,255,0.02)" }}>
        <div className="flex items-center gap-2">
          <Terminal size={12} className="text-[#FF5A1F]/70" />
          {isRunning && <Loader2 size={11} className="animate-spin text-[#FF5A1F]" />}
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#FF5A1F]">
            {isRunning ? "Agent Running" : "Run Complete"}
          </span>
        </div>
        {jobsFound > 0 && (
          <div className="flex items-center gap-3 font-mono text-[10px] text-white/30">
            <span>{jobsFound} found</span>
            {appsSent > 0 && <span className="text-emerald-400/70">{appsSent} applied</span>}
            {appsFlagged > 0 && <span className="text-amber-400/70">{appsFlagged} flagged</span>}
            {appsSkipped > 0 && <span className="text-white/20">{appsSkipped} skipped</span>}
          </div>
        )}
      </div>

      {/* Event log */}
      <div className="font-mono text-xs overflow-y-auto max-h-72 p-4 space-y-1.5">
        {events.length === 0 && (
          <div className="text-white/20 italic">Waiting for agent events...</div>
        )}
        {events.map((ev, i) => {
          const icon = ev.icon
          const iconColor =
            icon === "+" ? "text-emerald-400" :
            icon === "-" ? "text-amber-400" :
            icon === "x" ? "text-rose-400" :
            icon === ">" ? "text-[#FF5A1F]" :
            "text-white/20"
          return (
            <div key={i} className="flex gap-3 items-start group">
              <span className="text-white/20 text-[10px] w-20 flex-shrink-0 mt-0.5">
                {formatTime(ev.ts)}
              </span>
              <span className={`flex-shrink-0 font-mono font-bold w-3 text-center ${iconColor}`}>
                {icon}
              </span>
              <span className="text-white/70 leading-relaxed">
                {ev.message}
                {ev.detail && (
                  <span className="ml-2 text-white/25 text-[10px] hidden group-hover:inline">
                    {ev.detail}
                  </span>
                )}
              </span>
            </div>
          )
        })}
        {isRunning && (
          <div className="flex gap-3 items-center">
            <span className="w-20 flex-shrink-0" />
            <Loader2 size={10} className="animate-spin text-[#FF5A1F] flex-shrink-0" />
            <span className="text-white/30 italic">{status || "Working..."}</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
