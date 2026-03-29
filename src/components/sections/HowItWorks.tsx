import { Search, Brain, SendHorizonal, LayoutDashboard, Settings2 } from "lucide-react"

const steps = [
  {
    num: "01",
    icon: Settings2,
    title: "Set Your Profile Once",
    punch: "Tell ApplyOS who you are.",
    detail: "Skills, target roles, location, stipend floor, resume — entered once, remembered forever. No re-entering. Ever.",
  },
  {
    num: "02",
    icon: Search,
    title: "Agent Hunts the Web",
    punch: "TinyFish takes over.",
    detail: "The agent opens Wellfound, navigates listings, handles pagination, and extracts every relevant job — all on the live web, no scraping shortcuts.",
  },
  {
    num: "03",
    icon: Brain,
    title: "Gemini Scores the Fit",
    punch: "Not every job deserves you.",
    detail: "Each listing is scored 0–100 against your profile by Gemini 2.0 Flash. A reason comes with every score. High fit? Queue. Low fit? Skip. Borderline? Flagged for you.",
  },
  {
    num: "04",
    icon: SendHorizonal,
    title: "Applies Autonomously",
    punch: "Forms filled. Submitted. Done.",
    detail: "For jobs above your threshold, the agent opens the application page, fills every field, generates a personalized cover letter, uploads your resume, and hits submit.",
  },
  {
    num: "05",
    icon: LayoutDashboard,
    title: "You Wake Up to Results",
    punch: "Your daily dispatch.",
    detail: "Dashboard shows applied, skipped, and flagged. Timestamps, scores, reasons. You review what matters. Nothing else.",
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-24 max-w-7xl mx-auto px-6">
      <div className="mb-16 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="font-mono text-xs text-accent uppercase tracking-widest mb-3">// How It Works</div>
          <h2 className="font-display font-900 text-5xl md:text-6xl uppercase leading-none text-ink">
            Five steps.<br />
            <span className="text-accent">Zero effort.</span>
          </h2>
        </div>
        <p className="font-body text-base text-inkMuted max-w-sm leading-relaxed">
          From profile to submitted application — fully autonomous, every morning.
        </p>
      </div>

      <div className="relative">
        {/* Vertical connector line */}
        <div className="absolute left-[2.35rem] top-8 bottom-8 w-px bg-gradient-to-b from-accent via-ink/20 to-transparent hidden md:block" />

        <div className="flex flex-col gap-0">
          {steps.map((step, i) => {
            const Icon = step.icon
            return (
              <div
                key={i}
                className="group flex gap-8 p-6 md:p-8 rounded-2xl hover:bg-surface transition-all duration-300 cursor-default relative"
              >
                {/* Step number + icon */}
                <div className="flex-shrink-0 flex flex-col items-center gap-2">
                  <div className="w-12 h-12 rounded-xl bg-steel group-hover:bg-accent transition-colors duration-300 flex items-center justify-center relative z-10">
                    <Icon size={20} className="text-bg" />
                  </div>
                  <div className="font-mono text-xs text-inkMuted/50 font-500">{step.num}</div>
                </div>

                {/* Content */}
                <div className="flex-1 pt-1">
                  <div className="flex items-baseline gap-3 mb-1 flex-wrap">
                    <h3 className="font-display font-800 text-2xl uppercase tracking-wide text-ink">{step.title}</h3>
                    <span className="font-body text-sm text-accent font-500 italic">{step.punch}</span>
                  </div>
                  <p className="font-body text-base text-inkMuted leading-relaxed max-w-2xl">{step.detail}</p>
                </div>

                {/* Hover accent */}
                <div className="absolute left-0 top-2 bottom-2 w-0.5 bg-accent scale-y-0 group-hover:scale-y-100 transition-transform duration-300 origin-top rounded-full" />
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
