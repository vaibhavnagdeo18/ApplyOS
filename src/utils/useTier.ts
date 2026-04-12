/**
 * useTier — fetches the current user's subscription tier + limits from the backend.
 * Caches in module scope for the session so every component gets the same object.
 */
import { useState, useEffect } from "react"
import { getAuthHeaders } from "@/utils/firebase"

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:8000"

export interface TierLimits {
  tier: "free" | "pro" | "power"
  monthly_apps: number      // 9999 = unlimited
  daily_limit: number
  platforms: number         // max number of platforms accessible
  preference_learning: boolean
  analytics: boolean
  price_inr: number
}

const DEFAULT: TierLimits = {
  tier: "free",
  monthly_apps: 150,
  daily_limit: 5,
  platforms: 1,
  preference_learning: false,
  analytics: false,
  price_inr: 0,
}

// Module-level cache — avoids re-fetching across components
let _cached: TierLimits | null = null
let _fetchPromise: Promise<TierLimits> | null = null

async function fetchTier(): Promise<TierLimits> {
  if (_cached) return _cached
  if (_fetchPromise) return _fetchPromise

  _fetchPromise = getAuthHeaders()
    .then(headers => fetch(`${API_BASE}/api/billing/tier`, { headers }))
    .then(r => r.ok ? r.json() : DEFAULT)
    .then(d => { _cached = d; return d })
    .catch(() => DEFAULT)

  return _fetchPromise
}

/** Call this to bust the cache after a successful payment. */
export function invalidateTierCache() {
  _cached = null
  _fetchPromise = null
}

export function useTier() {
  const [tier, setTier] = useState<TierLimits>(_cached ?? DEFAULT)
  const [loading, setLoading] = useState(!_cached)

  useEffect(() => {
    let cancelled = false
    fetchTier().then(d => { if (!cancelled) { setTier(d); setLoading(false) } })
    return () => { cancelled = true }
  }, [])

  const isLocked = (feature: "platforms" | "preference_learning" | "analytics") => {
    if (feature === "platforms") return false  // checked per-platform
    return !tier[feature]
  }

  const isPlatformAllowed = (platformIndex: number) =>
    platformIndex < tier.platforms

  const canRunAgent = (appsThisMonth: number) =>
    tier.monthly_apps === 9999 || appsThisMonth < tier.monthly_apps

  return { tier, loading, isLocked, isPlatformAllowed, canRunAgent }
}
