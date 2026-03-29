import { Brain, Globe, ShieldCheck, FileText, LayoutDashboard, Zap } from "lucide-react"

const features = [
  {
    icon: Globe,
    title: "Live Web Browsing",
    desc: "Powered by TinyFish Web Agent API — navigates real job platforms, handles dynamic UIs, pagination, and multi-step forms that break every other tool.",
    tag: "Core",
  },
  {
    icon: Brain,
    title: "Fit Score Engine",
    desc: "Gemini 2.0 Flash scores each listing 0–100 against your exact profile. You get a score and a reason — not a guess.",
    tag: "AI",
  },
  {
    icon: FileText,
    title: "Cover Letter Generation",
    desc: "Every application gets a tailored cover letter written from your profile and the specific job description. No templates. No fluff.",
    tag: "AI",
  },
  {
    icon: ShieldCheck,
    title: "Human-in-the-Loop",
    desc: "Set your confidence threshold. Cap daily applications. Blacklist companies. ApplyOS applies autonomously — but always on your terms.",
    tag: "Control",
  },
  {
    icon: LayoutDashboard,
    title: "Application Dashboard",
    desc: "Full log of every applied, skipped, and flagged job — with scores, timestamps, and reasons. You always know exactly what happened.",
    tag: "Visibility",
  },
  {
    icon: Zap,
    title: "Daily Autonomous Runs",
    desc: "Scheduled to run every morning. No prompts needed. No babysitting. Set it once, let it work while you focus on what matters.",
    tag: "Automation",
  },
]

export function Features() {
  return (
    <section id="features" className="py-24 bg-surface border-y border-ink/10">
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-16 text-center">
          <div className="font-mono text-xs text-accent uppercase tracking-widest mb-3">// Features</div>
          <h2 className="font-display font-900 text-5xl md:text-6xl uppercase leading-none text-ink">
            Everything the grind<br />
            <span className="text-accent">was doing for you.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-ink/10 rounded-2xl overflow-hidden border border-ink/10">
          {features.map((f, i) => {
            const Icon = f.icon
            return (
              <div
                key={i}
                className="group bg-surface hover:bg-bg p-8 transition-all duration-300 relative overflow-hidden"
              >
                {/* Hover accent corner */}
                <div className="absolute top-0 right-0 w-16 h-16 bg-accent/10 rounded-bl-3xl scale-0 group-hover:scale-100 transition-transform duration-300 origin-top-right" />

                <div className="flex items-start justify-between mb-5">
                  <div className="w-12 h-12 rounded-xl bg-steel group-hover:bg-accent transition-colors duration-300 flex items-center justify-center">
                    <Icon size={20} className="text-bg" />
                  </div>
                  <span className="font-mono text-xs text-inkMuted/60 uppercase tracking-widest border border-ink/10 px-2 py-0.5 rounded-full">
                    {f.tag}
                  </span>
                </div>

                <h3 className="font-display font-800 text-xl uppercase tracking-wide text-ink mb-3">{f.title}</h3>
                <p className="font-body text-sm text-inkMuted leading-relaxed">{f.desc}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
