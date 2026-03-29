export function Problem() {
  const stats = [
    {
      num: "4.2",
      unit: "hrs",
      label: "wasted daily",
      detail: "Average time a job seeker spends on applications. Most of it is copy-paste.",
    },
    {
      num: "6+",
      unit: "",
      label: "platforms to check",
      detail: "LinkedIn. Internshala. Wellfound. Unstop. Naukri. And more — every single day.",
    },
    {
      num: "90",
      unit: "%",
      label: "mechanical labor",
      detail: "Filling forms. Uploading resumes. Writing cover letters. None of it needs your brain.",
    },
    {
      num: "0",
      unit: "",
      label: "tools that fully automate this",
      detail: "Alerts exist. Generic agents exist. A purpose-built autonomous applicant doesn't. Until now.",
    },
  ]

  return (
    <section className="py-24 border-y border-ink/10 bg-steel relative overflow-hidden">
      {/* Texture */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 39px, rgba(240,237,232,0.5) 39px, rgba(240,237,232,0.5) 40px)",
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-6">
        <div className="mb-16 max-w-xl">
          <div className="font-mono text-xs text-accent uppercase tracking-widest mb-3">// The Problem</div>
          <h2 className="font-display font-900 text-5xl md:text-6xl uppercase leading-none text-bg">
            Job hunting is<br />
            <span className="text-accent">broken.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0 border border-bg/10 rounded-xl overflow-hidden">
          {stats.map((s, i) => (
            <div
              key={i}
              className={`p-8 relative ${i < stats.length - 1 ? "border-r border-b border-bg/10 sm:border-b-0" : ""} group hover:bg-bg/5 transition-colors duration-300`}
            >
              <div className="mb-4">
                <span className="font-display font-900 text-6xl leading-none text-bg">{s.num}</span>
                <span className="font-display font-700 text-3xl text-accent">{s.unit}</span>
              </div>
              <div className="font-display font-700 text-lg uppercase tracking-wide text-bg/80 mb-3">{s.label}</div>
              <div className="font-body text-sm text-bg/50 leading-relaxed">{s.detail}</div>
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent scale-x-0 group-hover:scale-x-100 transition-transform duration-300 origin-left" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
