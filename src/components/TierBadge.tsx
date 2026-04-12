/**
 * TierBadge — shows the user's current subscription tier (FREE / PRO / POWER)
 * with a usage bar and an upgrade CTA when approaching the free limit.
 *
 * Fetches from GET /api/billing/tier on mount.
 * Falls back to FREE if the backend is unavailable.
 */
import { useState, useEffect } from "react"
import { Zap } from "lucide-react"
import { getAuthHeaders } from "@/utils/firebase"

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:8000"

interface TierData {
  tier: string
  monthly_apps: number
  daily_limit: number
  platforms: number
  preference_learning: boolean
  analytics: boolean
  price_usd: number
}

interface TierBadgeProps {
  userId: string
  appsUsedThisMonth?: number   // pass in from parent if known, else badge fetches
  onUpgradeClick?: () => void
}

const TIER_STYLE: Record<string, { label: string; color: string; bg: string; border: string }> = {
  free:  { label: "FREE",  color: "#636b82", bg: "rgba(99,107,130,0.12)",  border: "rgba(99,107,130,0.25)"  },
  pro:   { label: "PRO",   color: "#f0c44a", bg: "rgba(240,196,74,0.12)",  border: "rgba(240,196,74,0.25)"  },
  power: { label: "POWER", color: "#a78bfa", bg: "rgba(167,139,250,0.12)", border: "rgba(167,139,250,0.25)" },
}

export function TierBadge({ userId, appsUsedThisMonth = 0, onUpgradeClick }: TierBadgeProps) {
  const [tier, setTier] = useState<TierData | null>(null)

  useEffect(() => {
    getAuthHeaders().then(authHeaders =>
      fetch(`${API_BASE}/api/billing/tier`, { headers: authHeaders })
        .then(r => r.ok ? r.json() : null)
        .then(d => { if (d) setTier(d) })
        .catch(() => {})
    )
  }, [userId])

  if (!tier) return null

  const style  = TIER_STYLE[tier.tier] ?? TIER_STYLE.free
  const limit  = tier.monthly_apps === 9999 ? Infinity : tier.monthly_apps
  const pct    = limit === Infinity ? 0 : Math.min(100, (appsUsedThisMonth / limit) * 100)
  const nearLimit = pct >= 60 && tier.tier === "free"

  return (
    <div className="flex items-center gap-2.5">
      {/* Tier pill */}
      <span
        className="font-mono text-[10px] px-2 py-0.5 rounded tracking-widest"
        style={{ color: style.color, background: style.bg, border: `1px solid ${style.border}` }}
      >
        {style.label}
      </span>

      {/* Usage */}
      <div className="flex items-center gap-1.5">
        <div className="w-20 h-1 rounded-full bg-ink/10 overflow-hidden">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${pct}%`,
              background: pct >= 80 ? "#ef5f5f" : pct >= 60 ? "#f0c44a" : style.color,
            }}
          />
        </div>
        <span className="font-mono text-[10px] text-inkMuted/50">
          {appsUsedThisMonth}/{limit === Infinity ? "∞" : limit}
        </span>
      </div>

      {/* Upgrade CTA */}
      {nearLimit && (
        <button
          onClick={onUpgradeClick}
          className="flex items-center gap-1 font-mono text-[10px] text-yellow-400 hover:text-yellow-300 transition-colors"
        >
          <Zap size={9} />
          Upgrade
        </button>
      )}
    </div>
  )
}
