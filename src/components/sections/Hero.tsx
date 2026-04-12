import { useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"
import { useNavigate } from "react-router-dom"

export function Hero() {
  const heroRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    const els = heroRef.current?.querySelectorAll(".hero-animate")
    els?.forEach((el, i) => {
      setTimeout(() => {
        el.classList.remove("opacity-0", "translate-y-8")
        el.classList.add("opacity-100", "translate-y-0")
      }, i * 120)
    })
  }, [])

  return (
    <section
      ref={heroRef}
      className="relative min-h-screen flex flex-col items-center justify-center pt-20 pb-16 overflow-hidden"
    >
      {/* Background texture lines */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ink/15 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-ink/15 to-transparent" />
        {[...Array(8)].map((_, i) => (
          <div
            key={i}
            className="absolute top-0 bottom-0 w-px bg-ink/[0.04]"
            style={{ left: `${(i + 1) * 12.5}%` }}
          />
        ))}
      </div>

      {/* Accent blob */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-accent/8 blur-[120px] pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-6 w-full">
        <div className="max-w-4xl mx-auto text-center">

          {/* Headline */}
          <h1 className="hero-animate opacity-0 translate-y-8 transition-all duration-700 font-display font-900 uppercase leading-[0.9] tracking-tight text-ink mb-6">
            <span className="block text-[clamp(4rem,10vw,9rem)]">Your Job</span>
            <span className="block text-[clamp(4rem,10vw,9rem)] text-accent">Hunt.</span>
            <span className="block text-[clamp(4rem,10vw,9rem)]">Automated.</span>
          </h1>

          {/* Subheadline */}
          <p className="hero-animate opacity-0 translate-y-8 transition-all duration-700 font-body text-lg md:text-xl text-inkMuted max-w-2xl mx-auto leading-relaxed mb-10">
            ApplyOS browses Wellfound, scores every listing against your profile,
            and submits applications — autonomously, every single day. You wake up
            to results.
          </p>

          {/* CTAs */}
          <div className="hero-animate opacity-0 translate-y-8 transition-all duration-700 flex flex-col sm:flex-row gap-4 justify-center mb-16">
            <Button
              onClick={() => navigate('/dashboard')}
              size="lg"
              className="group text-base px-8 h-13 bg-accent text-white font-display font-700 uppercase tracking-wide hover:bg-accentDark active:scale-95 w-full sm:w-auto transition-all hover:-translate-y-px hover:shadow-[0_8px_24px_rgba(232,82,10,0.35)]"
            >
              Start Applying Free
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-1 ml-2" />
            </Button>
            <button
              onClick={() => navigate('/dashboard')}
              className="group text-base px-8 h-13 rounded-lg font-display font-700 uppercase tracking-wide text-ink/70 border border-ink/20 hover:border-accent/50 hover:text-ink hover:shadow-[0_0_16px_rgba(232,82,10,0.15)] active:scale-95 w-full sm:w-auto transition-all"
            >
              Watch Demo
            </button>
          </div>

          {/* Stats bar */}
          <div className="hero-animate opacity-0 translate-y-8 transition-all duration-700 grid grid-cols-3 gap-4 max-w-2xl mx-auto border-t border-ink/10 pt-10">
            {[
              { num: "4hrs", label: "Saved daily per user" },
              { num: "100%", label: "Autonomous execution" },
              { num: "0", label: "Manual form fills" },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <div className="font-display font-900 text-4xl md:text-5xl text-ink leading-none mb-1">{s.num}</div>
                <div className="font-body text-xs text-inkMuted tracking-wide uppercase">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Browser mockup */}
        <div className="hero-animate opacity-0 translate-y-8 transition-all duration-700 mt-16 max-w-4xl mx-auto">
          <BrowserMockup />
        </div>
      </div>
    </section>
  )
}

function BrowserMockup() {
  const jobs = [
    { title: "AI Engineer Intern", company: "Anthropic", score: 94, status: "applied", tag: "Top Match" },
    { title: "GenAI Developer", company: "Notion Labs", score: 81, status: "applied", tag: null },
    { title: "LLM Research Intern", company: "Cohere", score: 76, status: "applied", tag: null },
    { title: "ML Platform Intern", company: "Scale AI", score: 64, status: "flagged", tag: "Review" },
    { title: "Data Engineer Intern", company: "Snowflake", score: 48, status: "skipped", tag: null },
  ]

  return (
    <div className="rounded-xl overflow-hidden border border-ink/15 shadow-2xl shadow-ink/10">
      {/* Browser chrome */}
      <div className="bg-steel px-4 py-3 flex items-center gap-3">
        <div className="flex gap-1.5">
          <div className="w-3 h-3 rounded-full bg-red-400" />
          <div className="w-3 h-3 rounded-full bg-yellow-400" />
          <div className="w-3 h-3 rounded-full bg-green-400" />
        </div>
        <div className="flex-1 bg-steelLight rounded px-3 py-1 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-accent animate-pulse2" />
          <span className="font-mono text-xs text-bg/60 tracking-wide">applyos.agent — wellfound.com/jobs</span>
        </div>
        <div className="font-mono text-xs text-bg/40">agent running</div>
      </div>

      {/* App content */}
      <div className="bg-[#F8F5F0] p-5">
        {/* Header row */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="font-display font-700 text-lg uppercase tracking-wide text-ink">Application Feed</div>
            <div className="font-mono text-xs text-inkMuted mt-0.5">Today · 5 processed · 3 applied · 1 flagged</div>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="font-mono text-xs text-green-700 font-500">Agent Active</span>
          </div>
        </div>

        {/* Job rows */}
        <div className="flex flex-col gap-2">
          {jobs.map((j, i) => (
            <div
              key={i}
              className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
                j.status === "applied"
                  ? "bg-white border-ink/10"
                  : j.status === "flagged"
                  ? "bg-yellow-50 border-yellow-200"
                  : "bg-ink/3 border-ink/8 opacity-60"
              }`}
              style={{ animationDelay: `${i * 0.1}s` }}
            >
              {/* Score circle */}
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center font-display font-800 text-sm flex-shrink-0 ${
                  j.score >= 80
                    ? "bg-accent text-white"
                    : j.score >= 65
                    ? "bg-yellow-100 text-yellow-800"
                    : "bg-ink/8 text-inkMuted"
                }`}
              >
                {j.score}
              </div>

              {/* Job info */}
              <div className="flex-1 min-w-0">
                <div className="font-body font-500 text-sm text-ink truncate">{j.title}</div>
                <div className="font-body text-xs text-inkMuted">{j.company}</div>
              </div>

              {/* Tag */}
              {j.tag && (
                <div
                  className={`text-xs font-display font-700 uppercase tracking-wider px-2 py-0.5 rounded ${
                    j.tag === "Top Match"
                      ? "bg-accent/15 text-accent"
                      : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {j.tag}
                </div>
              )}

              {/* Status */}
              <div
                className={`text-xs font-mono px-2 py-0.5 rounded font-500 ${
                  j.status === "applied"
                    ? "bg-green-100 text-green-700"
                    : j.status === "flagged"
                    ? "bg-yellow-100 text-yellow-700"
                    : "bg-ink/8 text-inkMuted"
                }`}
              >
                {j.status}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
