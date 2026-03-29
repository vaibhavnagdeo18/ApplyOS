import { CheckCircle2, Clock, AlertCircle, TrendingUp } from "lucide-react"

export function ProductMockup() {
  const applications = [
    { title: "AI Engineer Intern", company: "Anthropic", score: 94, status: "applied", time: "08:02 AM", coverLetter: true },
    { title: "GenAI Developer", company: "Notion Labs", score: 81, status: "applied", time: "08:04 AM", coverLetter: true },
    { title: "LLM Research Intern", company: "Cohere", score: 76, status: "applied", time: "08:06 AM", coverLetter: true },
    { title: "ML Platform Intern", company: "Scale AI", score: 64, status: "flagged", time: "08:07 AM", coverLetter: false },
    { title: "Data Analyst Intern", company: "Stripe", score: 71, status: "applied", time: "08:09 AM", coverLetter: true },
    { title: "Backend Engineer Intern", company: "Plaid", score: 45, status: "skipped", time: "08:10 AM", coverLetter: false },
  ]

  return (
    <section id="product" className="py-24 max-w-7xl mx-auto px-6">
      <div className="mb-16 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="font-mono text-xs text-accent uppercase tracking-widest mb-3">// Dashboard Preview</div>
          <h2 className="font-display font-900 text-5xl md:text-6xl uppercase leading-none text-ink">
            This is what you<br />
            <span className="text-accent">wake up to.</span>
          </h2>
        </div>
        <p className="font-body text-base text-inkMuted max-w-xs leading-relaxed">
          A full report. Every morning. While you were sleeping.
        </p>
      </div>

      {/* Dashboard shell */}
      <div className="rounded-2xl border border-ink/15 overflow-hidden shadow-2xl shadow-ink/8">
        {/* Top bar */}
        <div className="bg-steel px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="font-display font-800 text-lg uppercase tracking-wider text-bg">
              Apply<span className="text-accent">OS</span>
            </div>
            <div className="h-4 w-px bg-bg/20" />
            <div className="font-mono text-xs text-bg/50">Dashboard</div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="font-mono text-xs text-bg/60">Agent ran 08:02 AM today</span>
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-ink/10 border-b border-ink/10">
          {[
            { icon: TrendingUp, label: "Applications", val: "5", color: "text-green-600" },
            { icon: AlertCircle, label: "Flagged", val: "1", color: "text-yellow-600" },
            { icon: Clock, label: "Skipped", val: "1", color: "text-inkMuted" },
            { icon: CheckCircle2, label: "Avg Fit Score", val: "75", color: "text-accent" },
          ].map((s, i) => {
            const Icon = s.icon
            return (
              <div key={i} className="bg-bg p-5 flex items-center gap-4">
                <div className={`${s.color}`}>
                  <Icon size={20} />
                </div>
                <div>
                  <div className={`font-display font-900 text-3xl leading-none ${s.color}`}>{s.val}</div>
                  <div className="font-body text-xs text-inkMuted mt-0.5">{s.label}</div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Table */}
        <div className="bg-bg">
          <div className="grid grid-cols-[1fr_auto_auto_auto] md:grid-cols-[2fr_1fr_auto_auto_auto] gap-0 border-b border-ink/8 px-6 py-3">
            <div className="font-mono text-xs text-inkMuted uppercase tracking-widest">Job</div>
            <div className="hidden md:block font-mono text-xs text-inkMuted uppercase tracking-widest">Company</div>
            <div className="font-mono text-xs text-inkMuted uppercase tracking-widest text-center">Score</div>
            <div className="font-mono text-xs text-inkMuted uppercase tracking-widest text-center">Cover</div>
            <div className="font-mono text-xs text-inkMuted uppercase tracking-widest text-center">Status</div>
          </div>

          {applications.map((app, i) => (
            <div
              key={i}
              className={`grid grid-cols-[1fr_auto_auto_auto] md:grid-cols-[2fr_1fr_auto_auto_auto] gap-0 px-6 py-4 border-b border-ink/5 items-center transition-colors hover:bg-surface/50 ${
                app.status === "skipped" ? "opacity-50" : ""
              }`}
            >
              <div>
                <div className="font-body font-500 text-sm text-ink">{app.title}</div>
                <div className="font-mono text-xs text-inkMuted mt-0.5">{app.time}</div>
              </div>
              <div className="hidden md:block font-body text-sm text-inkMuted">{app.company}</div>
              <div className="flex justify-center">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-display font-800 text-sm ${
                    app.score >= 80
                      ? "bg-accent text-white"
                      : app.score >= 65
                      ? "bg-yellow-100 text-yellow-700"
                      : "bg-ink/8 text-inkMuted"
                  }`}
                >
                  {app.score}
                </div>
              </div>
              <div className="flex justify-center">
                {app.coverLetter ? (
                  <CheckCircle2 size={16} className="text-green-500" />
                ) : (
                  <span className="text-inkMuted/30 text-xs">—</span>
                )}
              </div>
              <div className="flex justify-center">
                <span
                  className={`font-mono text-xs px-2 py-1 rounded font-500 ${
                    app.status === "applied"
                      ? "bg-green-100 text-green-700"
                      : app.status === "flagged"
                      ? "bg-yellow-100 text-yellow-700"
                      : "bg-ink/8 text-inkMuted"
                  }`}
                >
                  {app.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
