import { Check, X, Minus } from "lucide-react"

const rows = [
  { feature: "Autonomous daily runs", applyos: true, manual: false, generic: false },
  { feature: "Job fit scoring with reasons", applyos: true, manual: false, generic: false },
  { feature: "Personalized cover letters", applyos: true, manual: "effort", generic: false },
  { feature: "Remembers your profile", applyos: true, manual: false, generic: false },
  { feature: "Multi-platform browsing", applyos: true, manual: "effort", generic: "partial" },
  { feature: "Form fill + submission", applyos: true, manual: "effort", generic: "partial" },
  { feature: "Human-in-the-loop controls", applyos: true, manual: true, generic: false },
  { feature: "Application log + dashboard", applyos: true, manual: false, generic: false },
  { feature: "No prompt needed each time", applyos: true, manual: false, generic: false },
  { feature: "Free to use", applyos: true, manual: true, generic: "partial" },
]

type CellValue = boolean | string

function Cell({ val }: { val: CellValue }) {
  if (val === true) return <div className="flex justify-center"><Check size={18} className="text-accent" strokeWidth={2.5} /></div>
  if (val === false) return <div className="flex justify-center"><X size={18} className="text-inkMuted/30" strokeWidth={2} /></div>
  if (val === "effort") return <div className="flex justify-center"><Minus size={18} className="text-yellow-500" strokeWidth={2} /></div>
  if (val === "partial") return <div className="flex justify-center"><Minus size={18} className="text-yellow-500" strokeWidth={2} /></div>
  return null
}

export function Comparison() {
  return (
    <section id="compare" className="py-24 max-w-7xl mx-auto px-6">
      <div className="mb-16 text-center">
        <div className="font-mono text-xs text-accent uppercase tracking-widest mb-3">// Compare</div>
        <h2 className="font-display font-900 text-5xl md:text-6xl uppercase leading-none text-ink">
          Not another alert tool.<br />
          <span className="text-accent">An agent that acts.</span>
        </h2>
      </div>

      <div className="rounded-2xl border border-ink/10 overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-[2fr_1fr_1fr_1fr] bg-steel">
          <div className="px-6 py-4 font-mono text-xs text-bg/40 uppercase tracking-widest">Feature</div>
          {[
            { label: "ApplyOS", highlight: true },
            { label: "Manual Hunt", highlight: false },
            { label: "Generic Agents", highlight: false },
          ].map((col) => (
            <div
              key={col.label}
              className={`px-4 py-4 text-center font-display font-700 text-sm uppercase tracking-wider ${
                col.highlight ? "text-accent" : "text-bg/50"
              }`}
            >
              {col.label}
              {col.highlight && (
                <div className="w-1 h-1 rounded-full bg-accent mx-auto mt-1.5" />
              )}
            </div>
          ))}
        </div>

        {/* Rows */}
        {rows.map((row, i) => (
          <div
            key={i}
            className={`grid grid-cols-[2fr_1fr_1fr_1fr] border-b border-ink/5 last:border-0 hover:bg-surface transition-colors duration-150 ${
              i % 2 === 0 ? "bg-bg" : "bg-surface/50"
            }`}
          >
            <div className="px-6 py-4 font-body text-sm text-ink">{row.feature}</div>
            <div className="px-4 py-4 relative">
              <div className="absolute inset-0 bg-accent/5 border-x border-accent/10" />
              <Cell val={row.applyos} />
            </div>
            <div className="px-4 py-4"><Cell val={row.manual} /></div>
            <div className="px-4 py-4"><Cell val={row.generic} /></div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-6 mt-4 justify-center">
        {[
          { icon: <Check size={14} className="text-accent" />, label: "Fully supported" },
          { icon: <Minus size={14} className="text-yellow-500" />, label: "Partial / manual effort" },
          { icon: <X size={14} className="text-inkMuted/40" />, label: "Not supported" },
        ].map((l, i) => (
          <div key={i} className="flex items-center gap-2">
            {l.icon}
            <span className="font-body text-xs text-inkMuted">{l.label}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
