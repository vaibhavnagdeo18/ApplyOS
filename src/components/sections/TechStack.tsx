import { TechOrbit } from "@/components/ui/TechOrbit"

const techItems = [
  { name: "TinyFish", role: "Web Agent Infrastructure", color: "#0EA5E9", desc: "Autonomous browser sessions, dynamic rendering, form fills on live web" },
  { name: "Gemini 2.0 Flash", role: "AI Intelligence Layer", color: "#4285F4", desc: "Job fit scoring, cover letter generation, profile matching" },
  { name: "React + Vite", role: "Frontend Dashboard", color: "#61DAFB", desc: "Fast, reactive UI — application feed, profile setup, flagged reviews" },
  { name: "FastAPI", role: "Backend Orchestration", color: "#009688", desc: "Python backend wiring TinyFish, Gemini, and Firebase together" },
  { name: "Firebase", role: "Database & Storage", color: "#FF9100", desc: "Profile, job logs, scores — free Spark plan, no card required" },
  { name: "Python", role: "Agent Scripting", color: "#3776AB", desc: "Core automation logic, TinyFish API calls, Gemini integration" },
]

export function TechStack() {
  return (
    <section id="tech-stack" className="py-24 bg-steel border-y border-bg/10 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6">
        <div className="mb-16 text-center">
          <div className="font-mono text-xs text-accent uppercase tracking-widest mb-3">// Tech Stack</div>
          <h2 className="font-display font-900 text-5xl md:text-6xl uppercase leading-none text-bg">
            Built on real<br />
            <span className="text-accent">infrastructure.</span>
          </h2>
          <p className="font-body text-base text-bg/50 mt-4 max-w-lg mx-auto">
            Every tool is free tier, no card required, and production-grade.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Orbit UI - Left column */}
          <div className="lg:col-span-5 relative w-full flex items-center justify-center p-4">
            <TechOrbit />
          </div>

          {/* Tech list - Right column */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            {techItems.map((t, i) => (
              <div
                key={i}
                className="group flex items-start gap-4 p-4 rounded-xl border border-bg/10 hover:border-bg/25 hover:bg-bg/5 transition-all duration-300"
              >
                <div
                  className="w-2 h-2 rounded-full flex-shrink-0 mt-2"
                  style={{ backgroundColor: t.color, boxShadow: `0 0 8px ${t.color}80` }}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="font-display font-700 text-base uppercase tracking-wide text-bg">{t.name}</span>
                    <span className="font-mono text-xs text-bg/30 uppercase tracking-widest">{t.role}</span>
                  </div>
                  <p className="font-body text-sm text-bg/50 leading-relaxed">{t.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
