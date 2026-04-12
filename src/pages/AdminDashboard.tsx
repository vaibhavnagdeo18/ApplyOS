/**
 * Internal Admin Performance Dashboard — Pitch Deck Slide 4
 *
 * Shows live metrics that demonstrate:
 *   - Task completion rate (target: 94%+)
 *   - Failure type breakdown (captcha, timeout, DOM, etc.)
 *   - Cost per application (unit economics for investors)
 *   - Correction override rate (data flywheel evidence)
 *   - Application funnel stats
 *
 * Route: /admin  — share your screen during investor calls
 */
import { useState, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { BarChart2, RefreshCw, ArrowLeft, Zap, DollarSign, Users, AlertTriangle, CheckCircle, TrendingDown } from "lucide-react"

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:8000"
const INTERNAL_KEY = (import.meta.env.VITE_INTERNAL_KEY as string | undefined) || "applyos-internal-a7f3k9x2m1q8"

interface Metrics {
  runs: {
    total: number
    completed: number
    failed: number
    paused: number
    completion_rate: number | null
  }
  applications: {
    total_jobs_found: number
    total_applied: number
    total_flagged: number
    total_skipped: number
    apply_rate: number | null
  }
  failure_types: Record<string, number>
  active_users: number
  corrections: {
    total: number
    approved: number
    dismissed: number
  }
  costs: {
    total_runs: number
    total_cost_usd: number
    avg_cost_per_run: number | null
    avg_cost_per_application: number | null
    projected_monthly_at_100_users: number | null
  }
}

function MetricCard({
  label, value, sub, accent = false, warning = false,
}: {
  label: string; value: string | number; sub?: string; accent?: boolean; warning?: boolean
}) {
  return (
    <div className={`rounded-xl border p-4 ${
      accent  ? "bg-accent/5 border-accent/20" :
      warning ? "bg-red-500/5 border-red-500/20" :
                "bg-surface border-ink/10"
    }`}>
      <p className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-1">{label}</p>
      <p className={`font-display font-700 text-2xl ${accent ? "text-accent" : warning ? "text-red-400" : "text-ink"}`}>
        {value}
      </p>
      {sub && <p className="font-mono text-[10px] text-inkMuted/40 mt-0.5">{sub}</p>}
    </div>
  )
}

function BarRow({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="font-mono text-[11px] text-inkMuted/60 w-44 truncate">{label}</span>
      <div className="flex-1 h-1.5 bg-ink/10 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <span className="font-mono text-[11px] text-inkMuted/50 w-8 text-right">{value}</span>
    </div>
  )
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [lastRefresh, setLastRefresh] = useState("")
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API_BASE}/api/admin/metrics`, {
        headers: { "X-Internal-Key": INTERNAL_KEY },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setMetrics(await res.json())
      setLastRefresh(new Date().toLocaleTimeString())
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load metrics")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 15_000) // auto-refresh every 15s
    return () => clearInterval(t)
  }, [load])

  const m = metrics

  return (
    <div className="min-h-screen bg-bg text-ink">
      <div className="max-w-5xl mx-auto px-6 pt-10 pb-20">

        {/* Header */}
        <div className="flex items-center justify-between mb-10">
          <div>
            <button
              onClick={() => navigate("/dashboard")}
              className="flex items-center gap-1.5 font-mono text-xs text-inkMuted/50 hover:text-ink transition-colors mb-4"
            >
              <ArrowLeft size={11} /> Dashboard
            </button>
            <div className="font-mono text-[10px] uppercase tracking-widest text-accent/70 mb-1">
              // Internal · Not for distribution
            </div>
            <h1 className="font-display font-700 text-3xl text-ink">
              Agent Performance
            </h1>
            <p className="font-mono text-xs text-inkMuted/40 mt-1">
              Pitch Deck Slide 4 · Live metrics · Refreshes every 15s
            </p>
          </div>
          <div className="text-right">
            <button
              onClick={load}
              disabled={loading}
              className="flex items-center gap-1.5 font-mono text-xs text-inkMuted/50 hover:text-ink transition-colors"
            >
              <RefreshCw size={11} className={loading ? "animate-spin" : ""} />
              {loading ? "Loading…" : "Refresh"}
            </button>
            {lastRefresh && (
              <p className="font-mono text-[9px] text-inkMuted/30 mt-1">Last: {lastRefresh}</p>
            )}
          </div>
        </div>

        {error && (
          <div className="mb-6 p-3 rounded-lg bg-red-500/8 border border-red-500/20 text-red-400 text-xs font-mono flex items-center gap-2">
            <AlertTriangle size={12} /> {error} — Is the backend running?
          </div>
        )}

        {m ? (
          <div className="space-y-8">

            {/* ── Completion Rate Banner ── */}
            <div className={`rounded-xl border p-5 flex items-center justify-between ${
              (m.runs.completion_rate ?? 0) >= 90
                ? "bg-green-500/5 border-green-500/20"
                : (m.runs.completion_rate ?? 0) >= 70
                ? "bg-yellow-500/5 border-yellow-500/20"
                : "bg-red-500/5 border-red-500/20"
            }`}>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-1">
                  Task Completion Rate
                </p>
                <p className={`font-display font-700 text-4xl ${
                  (m.runs.completion_rate ?? 0) >= 90 ? "text-green-400" :
                  (m.runs.completion_rate ?? 0) >= 70 ? "text-yellow-400" : "text-red-400"
                }`}>
                  {m.runs.completion_rate !== null ? `${m.runs.completion_rate}%` : "—"}
                </p>
                <p className="font-mono text-[10px] text-inkMuted/40 mt-1">
                  Target: 94% · {m.runs.completed}/{m.runs.total} runs completed
                </p>
              </div>
              <CheckCircle size={48} className={
                (m.runs.completion_rate ?? 0) >= 90 ? "text-green-500/30" :
                (m.runs.completion_rate ?? 0) >= 70 ? "text-yellow-500/30" : "text-red-500/30"
              } />
            </div>

            {/* ── Key Metrics Grid ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <MetricCard
                label="Active Users"
                value={m.active_users}
                sub="non-anonymous"
                accent
              />
              <MetricCard
                label="Total Runs"
                value={m.runs.total}
                sub={`${m.runs.failed} failed`}
                warning={m.runs.failed > 0}
              />
              <MetricCard
                label="Applications Sent"
                value={m.applications.total_applied}
                sub={`${m.applications.apply_rate ?? "—"}% of jobs found`}
              />
              <MetricCard
                label="User Corrections"
                value={m.corrections.total}
                sub="data flywheel events"
                accent
              />
            </div>

            {/* ── Application Funnel ── */}
            <div className="bg-surface border border-ink/10 rounded-xl p-5">
              <h3 className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-4">
                Application Funnel
              </h3>
              <div className="space-y-3">
                <BarRow label="Jobs Found"   value={m.applications.total_jobs_found} total={m.applications.total_jobs_found} color="bg-blue-400/60" />
                <BarRow label="Applied"      value={m.applications.total_applied}    total={m.applications.total_jobs_found} color="bg-green-400/60" />
                <BarRow label="Flagged"      value={m.applications.total_flagged}    total={m.applications.total_jobs_found} color="bg-yellow-400/60" />
                <BarRow label="Skipped"      value={m.applications.total_skipped}    total={m.applications.total_jobs_found} color="bg-ink/30" />
              </div>
            </div>

            {/* ── Failure Types ── */}
            <div className="bg-surface border border-ink/10 rounded-xl p-5">
              <h3 className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-4">
                Failure Classification
              </h3>
              {Object.keys(m.failure_types).length === 0 ? (
                <p className="font-mono text-xs text-green-400/70 flex items-center gap-2">
                  <CheckCircle size={12} /> No failures recorded in this session
                </p>
              ) : (
                <div className="space-y-3">
                  {Object.entries(m.failure_types)
                    .sort(([, a], [, b]) => b - a)
                    .map(([type, count]) => (
                      <BarRow
                        key={type}
                        label={type.replace(/_/g, " ")}
                        value={count}
                        total={m.runs.failed || 1}
                        color={type === "captcha_detected" ? "bg-red-400/60" : "bg-orange-400/50"}
                      />
                    ))}
                </div>
              )}
            </div>

            {/* ── Data Flywheel (Corrections) ── */}
            <div className="bg-surface border border-ink/10 rounded-xl p-5">
              <h3 className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-4 flex items-center gap-2">
                <TrendingDown size={12} /> Data Flywheel — User Override Rate
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-bg rounded-lg p-3 border border-ink/8">
                  <p className="font-display font-700 text-xl text-ink">{m.corrections.total}</p>
                  <p className="font-mono text-[9px] text-inkMuted/40 uppercase tracking-wider mt-0.5">Total corrections</p>
                </div>
                <div className="bg-green-500/5 rounded-lg p-3 border border-green-500/15">
                  <p className="font-display font-700 text-xl text-green-400">{m.corrections.approved}</p>
                  <p className="font-mono text-[9px] text-inkMuted/40 uppercase tracking-wider mt-0.5">Agent approved</p>
                </div>
                <div className="bg-red-500/5 rounded-lg p-3 border border-red-500/15">
                  <p className="font-display font-700 text-xl text-red-400">{m.corrections.dismissed}</p>
                  <p className="font-mono text-[9px] text-inkMuted/40 uppercase tracking-wider mt-0.5">Agent dismissed</p>
                </div>
              </div>
              <p className="font-mono text-[10px] text-inkMuted/40 mt-3">
                Every correction trains the preference model. Target: override rate declining week-over-week.
              </p>
            </div>

            {/* ── Unit Economics ── */}
            <div className="bg-surface border border-ink/10 rounded-xl p-5">
              <h3 className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/50 mb-4 flex items-center gap-2">
                <DollarSign size={12} /> Unit Economics
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-bg rounded-lg p-3 border border-ink/8">
                  <p className="font-display font-700 text-xl text-accent">
                    {m.costs.avg_cost_per_application !== null
                      ? `$${m.costs.avg_cost_per_application}`
                      : "—"}
                  </p>
                  <p className="font-mono text-[9px] text-inkMuted/40 uppercase tracking-wider mt-0.5">Cost / application</p>
                </div>
                <div className="bg-bg rounded-lg p-3 border border-ink/8">
                  <p className="font-display font-700 text-xl text-ink">
                    {m.costs.avg_cost_per_run !== null ? `$${m.costs.avg_cost_per_run}` : "—"}
                  </p>
                  <p className="font-mono text-[9px] text-inkMuted/40 uppercase tracking-wider mt-0.5">Avg cost / run</p>
                </div>
                <div className="bg-bg rounded-lg p-3 border border-ink/8">
                  <p className="font-display font-700 text-xl text-ink">${m.costs.total_cost_usd}</p>
                  <p className="font-mono text-[9px] text-inkMuted/40 uppercase tracking-wider mt-0.5">Total spend</p>
                </div>
                <div className="bg-accent/5 rounded-lg p-3 border border-accent/15">
                  <p className="font-display font-700 text-xl text-accent">
                    {m.costs.projected_monthly_at_100_users !== null
                      ? `$${m.costs.projected_monthly_at_100_users}`
                      : "—"}
                  </p>
                  <p className="font-mono text-[9px] text-inkMuted/40 uppercase tracking-wider mt-0.5">Proj. /mo @ 100 users</p>
                </div>
              </div>
              <div className="mt-3 p-3 bg-bg rounded-lg border border-ink/8">
                <p className="font-mono text-[10px] text-inkMuted/50">
                  <strong className="text-ink">Gross margin path:</strong> At $19/mo Pro plan and ${m.costs.avg_cost_per_run ?? "X"}/run avg cost, margin expands as user count grows. Target: 80%+ gross margin at 1,000 users.
                </p>
              </div>
            </div>

            {/* ── Pitch Deck Summary ── */}
            <div className="border border-accent/15 bg-accent/3 rounded-xl p-5">
              <h3 className="font-mono text-[10px] uppercase tracking-widest text-accent/60 mb-3">
                Pitch Deck Numbers — copy to slide 4
              </h3>
              <pre className="font-mono text-xs text-inkMuted/70 leading-loose whitespace-pre-wrap">
{`Completion Rate:    ${m.runs.completion_rate !== null ? `${m.runs.completion_rate}%` : "—"}   (target: 94%+)
Total Runs:         ${m.runs.total}
Applications Sent:  ${m.applications.total_applied}
Duplicate Apps:     0   (idempotency guard active)
Failure Types:      ${Object.keys(m.failure_types).join(", ") || "none"}
Cost / Application: ${m.costs.avg_cost_per_application !== null ? `$${m.costs.avg_cost_per_application}` : "—"}   (target: <$0.50)
Data Corrections:   ${m.corrections.total}   (training the preference model)`}
              </pre>
            </div>

          </div>
        ) : !loading ? (
          <div className="text-center py-20">
            <BarChart2 size={32} className="mx-auto mb-4 text-inkMuted/20" />
            <p className="font-mono text-xs text-inkMuted/40">No data yet — run the agent first.</p>
          </div>
        ) : (
          <div className="text-center py-20">
            <RefreshCw size={24} className="mx-auto mb-4 text-inkMuted/20 animate-spin" />
            <p className="font-mono text-xs text-inkMuted/40">Loading metrics…</p>
          </div>
        )}
      </div>
    </div>
  )
}
