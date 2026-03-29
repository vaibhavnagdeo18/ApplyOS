import { useRef } from "react"
import { ShaderAnimation } from "@/components/ui/shader-animation"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"

export function CTASection() {
  const emailRef = useRef<HTMLInputElement>(null)

  return (
    <section className="relative overflow-hidden" style={{ minHeight: "480px" }}>
      {/* Shader animation as background */}
      <div className="absolute inset-0">
        <ShaderAnimation />
      </div>

      {/* Dark overlay for readability */}
      <div className="absolute inset-0 bg-steel/80" />

      {/* Grain on top */}
      <div
        className="absolute inset-0 opacity-[0.06] pointer-events-none"
        style={{
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='1'/%3E%3C/svg%3E\")",
        }}
      />

      {/* Content */}
      <div className="relative z-10 max-w-4xl mx-auto px-6 py-28 text-center flex flex-col items-center">
        <div className="font-mono text-xs text-accent uppercase tracking-widest mb-6">
          // Stop Grinding. Start Applying.
        </div>

        <h2 className="font-display font-900 text-6xl md:text-8xl uppercase leading-[0.88] tracking-tight text-bg mb-6">
          Your agent is<br />
          <span className="text-accent">ready to work.</span>
        </h2>

        <p className="font-body text-lg text-bg/60 max-w-xl leading-relaxed mb-10">
          Set your profile once. Wake up to applications already submitted.
          Let the grunt work go — forever.
        </p>

        {/* Email + CTA row */}
        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md">
          <input
            ref={emailRef}
            type="email"
            placeholder="your@email.com"
            className="flex-1 h-12 px-4 rounded font-body text-sm bg-bg/10 border border-bg/20 text-bg placeholder:text-bg/30 focus:outline-none focus:border-accent transition-colors"
          />
          <Button size="lg" className="group h-12 text-sm whitespace-nowrap">
            Join
            <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
          </Button>
        </div>

        <p className="font-body text-xs text-bg/30 mt-4">
          Built for the TinyFish $2M Pre-Accelerator Hackathon · No spam · No card required
        </p>
      </div>
    </section>
  )
}
