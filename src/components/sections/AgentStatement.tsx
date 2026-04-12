import { WebGLShader } from "@/components/ui/web-gl-shader"
import { ArrowRight } from "lucide-react"

export function AgentStatement() {
  return (
    <section className="relative w-full overflow-hidden"
             style={{ minHeight: "520px" }}>
      
      {/* WebGL shader fills entire section background */}
      <div className="absolute inset-0">
        <WebGLShader />
      </div>

      {/* Dark overlay — makes text readable over the shader */}
      <div className="absolute inset-0 bg-black/60" />

      {/* Grain texture overlay — matches landing page grain */}
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='1'/%3E%3C/svg%3E\")",
        }}
      />

      {/* Content — centered on top of shader */}
      <div className="relative z-10 max-w-5xl mx-auto px-6 py-28 
                      flex flex-col items-center text-center">
        
        {/* Section prefix label — matches landing page style */}
        <div className="font-mono text-xs text-accent uppercase 
                        tracking-widest mb-6">
          // The Agent Difference
        </div>

        {/* Main headline — Barlow Condensed heavy */}
        <h2 className="font-display font-900 uppercase leading-[0.88] 
                       tracking-tight text-white mb-6
                       text-[clamp(3rem,8vw,7rem)]">
          While you sleep,<br />
          <span className="text-accent">it never stops.</span>
        </h2>

        {/* Subtext */}
        <p className="font-body text-lg text-white/60 max-w-2xl 
                      leading-relaxed mb-10">
          ApplyOS does not wait for you to open a browser. 
          It does not need a prompt. Every morning, before you 
          wake up, it has already browsed Wellfound, scored every 
          listing against your profile, written your cover letters, 
          and submitted your applications.
        </p>

        {/* Three stat pills — progressive opacity, last one dominant */}
        <div className="flex flex-wrap gap-4 justify-center mb-10">
          {[
            { num: "08:02", label: "AM — Agent starts",            opacity: "opacity-60" },
            { num: "08:07", label: "AM — First application sent",  opacity: "opacity-80" },
            { num: "08:14", label: "AM — Run complete",            opacity: "opacity-100", highlight: true },
          ].map((s) => (
            <div
              key={s.label}
              className={`flex items-center gap-3 rounded-full px-5 py-2.5 backdrop-blur-sm ${s.opacity} ${
                s.highlight
                  ? "bg-accent/20 border border-accent/50"
                  : "bg-white/5 border border-white/15"
              }`}
            >
              {s.highlight && (
                <span className="relative flex h-1.5 w-1.5 flex-shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
                </span>
              )}
              <span className={`font-display font-900 text-xl leading-none ${s.highlight ? "text-accent" : "text-accent"}`}>
                {s.num}
              </span>
              <span className={`font-mono text-xs uppercase tracking-widest ${s.highlight ? "text-white/80" : "text-white/50"}`}>
                {s.label}
              </span>
            </div>
          ))}
        </div>

        {/* Liquid glass style CTA button */}
        <button
          className="relative group inline-flex items-center gap-3 
                     rounded-full px-8 py-4 font-display font-700 
                     text-base uppercase tracking-wide text-white 
                     border border-white/20 
                     bg-white/10 backdrop-blur-md
                     hover:bg-white/15 hover:border-white/30
                     active:scale-95 transition-all duration-300
                     shadow-[0_0_30px_rgba(232,82,10,0.2)]
                     hover:shadow-[0_0_40px_rgba(232,82,10,0.35)]"
          onClick={() => {
            document.getElementById('how-it-works')
              ?.scrollIntoView({ behavior: 'smooth' })
          }}
        >
          {/* Glass inner highlight */}
          <div className="absolute inset-0 rounded-full 
                          bg-gradient-to-b from-white/15 
                          to-transparent pointer-events-none" />
          
          {/* Glass distortion filter */}
          <div
            className="absolute inset-0 rounded-full 
                       overflow-hidden pointer-events-none -z-10"
            style={{ backdropFilter: 'blur(12px)' }}
          />

          <span className="relative z-10">See How It Works</span>
          <ArrowRight 
            size={16} 
            className="relative z-10 transition-transform 
                       group-hover:translate-x-1" 
          />

          {/* SVG glass filter — same as LiquidButton */}
          <svg className="hidden">
            <defs>
              <filter
                id="applyos-glass"
                x="0%" y="0%"
                width="100%" height="100%"
                colorInterpolationFilters="sRGB"
              >
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.05 0.05"
                  numOctaves="1"
                  seed="1"
                  result="turbulence"
                />
                <feGaussianBlur
                  in="turbulence"
                  stdDeviation="2"
                  result="blurredNoise"
                />
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="blurredNoise"
                  scale="70"
                  xChannelSelector="R"
                  yChannelSelector="B"
                  result="displaced"
                />
                <feGaussianBlur
                  in="displaced"
                  stdDeviation="4"
                  result="finalBlur"
                />
                <feComposite
                  in="finalBlur"
                  in2="finalBlur"
                  operator="over"
                />
              </filter>
            </defs>
          </svg>
        </button>

        {/* Bottom tagline */}
        <p className="font-mono text-xs text-white/25 
                      uppercase tracking-widest mt-8">
          Autonomous · Daily · Zero prompts needed
        </p>
      </div>
    </section>
  )
}
