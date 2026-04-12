/**
 * Upgrade page — lets users subscribe to PRO or POWER via Razorpay.
 *
 * Flow:
 *  1. User clicks a plan button
 *  2. Frontend calls POST /api/billing/order/{tier} → gets {order_id, amount, currency, key_id}
 *  3. Razorpay checkout modal opens with that order
 *  4. On success, Razorpay fires its webhook → backend upgrades the tier
 *  5. Page shows a success banner and redirects to /dashboard
 */
import { useState, useEffect } from "react"
import { CheckCircle, Zap, Crown, ArrowLeft, Loader2, Check, Sparkles } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { getAuthHeaders, getCurrentUid } from "@/utils/firebase"
import { invalidateTierCache } from "@/utils/useTier"

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:8000"

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Razorpay: any
  }
}

const FREE_FEATURES = [
  "5 applications / day",
  "1 job platform",
  "Basic AI job matching",
  "Chrome extension autofill",
]

const PLANS = [
  {
    id: "pro",
    name: "PRO",
    price: "₹199",
    strikePrice: "₹999",
    period: "/month",
    badge: "Most Popular",
    badgeColor: "#FF5A1F",
    accent: "#FF5A1F",
    glowColor: "rgba(255,90,31,0.18)",
    borderColor: "rgba(255,90,31,0.35)",
    cta: "Start Applying Smarter 🚀",
    features: [
      "50 applications / month",
      "10 applications / day",
      "3 job platforms",
      "Preference learning",
      "Priority queue",
    ],
  },
  {
    id: "power",
    name: "POWER",
    price: "₹499",
    strikePrice: "₹1,999",
    period: "/month",
    badge: "Best Value",
    badgeColor: "#a78bfa",
    accent: "#a78bfa",
    glowColor: "rgba(167,139,250,0.15)",
    borderColor: "rgba(167,139,250,0.3)",
    cta: "Unlock Full Automation ⚡",
    features: [
      "Unlimited applications",
      "50 applications / day",
      "All 5 platforms",
      "Preference learning",
      "Full analytics dashboard",
    ],
  },
]

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) { resolve(true); return }
    const script = document.createElement("script")
    script.src = "https://checkout.razorpay.com/v1/checkout.js"
    script.onload  = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export default function Upgrade() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState<string | null>(null)
  const [error, setError]     = useState("")
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (success) {
      const t = setTimeout(() => navigate("/dashboard?upgraded=true"), 2500)
      return () => clearTimeout(t)
    }
  }, [success, navigate])

  async function handleUpgrade(planId: string) {
    setError("")
    setLoading(planId)

    const scriptLoaded = await loadRazorpayScript()
    if (!scriptLoaded) {
      setError("Failed to load Razorpay. Check your internet connection.")
      setLoading(null)
      return
    }

    let orderData: { order_id: string; amount: number; currency: string; key_id: string }
    try {
      const res = await fetch(`${API_BASE}/api/billing/order/${planId}`, {
        method: "POST",
        headers: await getAuthHeaders(),
      })
      if (!res.ok) {
        const msg = await res.json().catch(() => ({ detail: "Unknown error" }))
        throw new Error(msg.detail || `HTTP ${res.status}`)
      }
      orderData = await res.json()
    } catch (e: unknown) {
      setError((e as Error).message)
      setLoading(null)
      return
    }

    const plan = PLANS.find(p => p.id === planId)!

    const options = {
      key:         orderData.key_id,
      amount:      orderData.amount,
      currency:    orderData.currency,
      name:        "ApplyOS",
      description: `${plan.name} — Early Adopter Pricing`,
      order_id:    orderData.order_id,
      prefill:     { name: "", email: "" },
      notes:       { user_id: getCurrentUid(), tier: planId },
      theme:       { color: "#FF5A1F" },
      handler: () => {
        invalidateTierCache()   // force re-fetch on next dashboard load
        setSuccess(true)
        setLoading(null)
      },
      modal: { ondismiss: () => setLoading(null) },
    }

    const rzp = new window.Razorpay(options)
    rzp.open()
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col items-center px-4 py-16 relative overflow-hidden">

      {/* Background ambient glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full pointer-events-none blur-[140px] z-0"
        style={{ background: "rgba(255,90,31,0.06)" }} />
      <div className="absolute bottom-0 right-0 w-[600px] h-[400px] rounded-full pointer-events-none blur-[160px] z-0"
        style={{ background: "rgba(167,139,250,0.04)" }} />

      <div className="relative z-10 w-full max-w-4xl flex flex-col items-center">

        {/* Back */}
        <button
          onClick={() => navigate("/dashboard")}
          className="self-start mb-10 flex items-center gap-2 text-white/40 hover:text-white/70 text-sm transition-colors font-mono"
        >
          <ArrowLeft size={14} /> Back to Dashboard
        </button>

        {/* Early adopter banner */}
        <div className="mb-6 flex items-center gap-2 rounded-full px-4 py-2 font-mono text-xs font-bold uppercase tracking-widest"
          style={{ background: "rgba(255,90,31,0.1)", border: "1px solid rgba(255,90,31,0.25)", color: "#FF5A1F" }}>
          <span className="animate-pulse">🔥</span>
          Early adopter pricing — will increase soon
        </div>

        {/* Heading */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-3">
            Get{" "}
            <span className="bg-gradient-to-r from-[#FF5A1F] to-[#ffcd75] bg-clip-text text-transparent">
              10x more
            </span>
            {" "}job responses with AI
          </h1>
          <p className="text-white/40 text-base max-w-md mx-auto">
            Apply faster, smarter, and land interviews sooner.
          </p>
        </div>

        {/* Success banner */}
        {success && (
          <div className="mb-8 flex items-center gap-3 font-mono text-sm rounded-xl px-5 py-3"
            style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)", color: "#34d399" }}>
            <CheckCircle size={16} />
            Payment successful! Redirecting to dashboard…
          </div>
        )}

        {/* Error banner */}
        {error && (
          <div className="mb-8 font-mono text-sm rounded-xl px-5 py-3"
            style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#f87171" }}>
            {error}
          </div>
        )}

        {/* Plan grid: Free + Pro + Power */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full mb-10">

          {/* ── FREE ── */}
          <div
            className="rounded-2xl p-6 flex flex-col gap-4"
            style={{
              background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.4)" }}>
                <Sparkles size={16} />
              </div>
              <div>
                <div className="font-mono text-base font-bold tracking-wider text-white/60">FREE</div>
                <div className="font-mono text-[10px] text-white/25 uppercase tracking-widest">Get started</div>
              </div>
            </div>

            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-bold text-white/50 tracking-tight">₹0</span>
              <span className="text-white/25 text-sm font-mono">/month</span>
            </div>

            <ul className="flex flex-col gap-2.5 flex-1">
              {FREE_FEATURES.map(f => (
                <li key={f} className="flex items-center gap-3 text-sm text-white/40">
                  <Check size={13} className="text-white/30 flex-shrink-0" />
                  {f}
                </li>
              ))}
            </ul>

            <button
              onClick={() => navigate("/dashboard")}
              className="mt-2 w-full py-2.5 rounded-xl font-mono text-sm font-bold transition-all text-white/40 hover:text-white/60"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              Continue Free
            </button>
          </div>

          {/* ── PRO + POWER ── */}
          {PLANS.map(plan => (
            <div
              key={plan.id}
              className="rounded-2xl p-6 flex flex-col gap-4 relative transition-all hover:-translate-y-1"
              style={{
                background: "rgba(255,255,255,0.03)",
                backdropFilter: "blur(10px)",
                border: `1px solid ${plan.borderColor}`,
                boxShadow: `0 0 48px ${plan.glowColor}`,
              }}
            >
              {/* Badge */}
              <div
                className="absolute -top-3 left-1/2 -translate-x-1/2 font-mono text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full"
                style={{ background: plan.badgeColor, color: "#fff", whiteSpace: "nowrap" }}
              >
                {plan.badge}
              </div>

              {/* Header */}
              <div className="flex items-center gap-3 mt-1">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: plan.glowColor, border: `1px solid ${plan.borderColor}`, color: plan.accent }}>
                  {plan.id === "pro" ? <Zap size={16} /> : <Crown size={16} />}
                </div>
                <div>
                  <div className="font-mono text-base font-bold tracking-wider" style={{ color: plan.accent }}>
                    {plan.name}
                  </div>
                  <div className="font-mono text-[10px] text-white/25 uppercase tracking-widest">Monthly plan</div>
                </div>
              </div>

              {/* Price */}
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold text-white tracking-tight">{plan.price}</span>
                <span className="text-white/30 text-sm font-mono">{plan.period}</span>
                <span className="font-mono text-xs line-through ml-1" style={{ color: "rgba(255,255,255,0.2)" }}>
                  {plan.strikePrice}
                </span>
              </div>

              {/* Limited offer badge */}
              <div className="inline-flex items-center gap-1.5 w-fit font-mono text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full"
                style={{ background: "rgba(255,90,31,0.1)", border: "1px solid rgba(255,90,31,0.2)", color: "#FF5A1F" }}>
                <span>⚡</span> Limited Offer
              </div>

              {/* Features */}
              <ul className="flex flex-col gap-2.5 flex-1">
                {plan.features.map(f => (
                  <li key={f} className="flex items-center gap-3 text-sm text-white/65">
                    <Check size={13} style={{ color: plan.accent, flexShrink: 0 }} />
                    {f}
                  </li>
                ))}
              </ul>

              {/* CTA */}
              <button
                onClick={() => handleUpgrade(plan.id)}
                disabled={!!loading || success}
                className="mt-2 w-full py-3 rounded-xl font-mono text-sm font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                style={{
                  background: loading === plan.id
                    ? "rgba(255,255,255,0.06)"
                    : `linear-gradient(135deg, ${plan.accent}, ${plan.id === "pro" ? "#ff8a5c" : "#c4b5fd"})`,
                  color: "#fff",
                  boxShadow: loading === plan.id ? "none" : `0 0 24px ${plan.glowColor}`,
                }}
              >
                {loading === plan.id
                  ? <><Loader2 size={14} className="animate-spin" /> Processing…</>
                  : plan.cta}
              </button>
            </div>
          ))}
        </div>

        {/* Trust signals */}
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-mono text-xs text-white/30">
          <span className="flex items-center gap-1.5">
            <span>✓</span> Cancel anytime
          </span>
          <span className="text-white/10">·</span>
          <span className="flex items-center gap-1.5">
            <span>🔒</span> Secure payments via Razorpay
          </span>
          <span className="text-white/10">·</span>
          <span className="flex items-center gap-1.5">
            <span>👥</span> Used by early adopters
          </span>
        </div>

      </div>
    </div>
  )
}
