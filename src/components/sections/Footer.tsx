import { Github, Twitter, Zap } from "lucide-react"

export function Footer() {
  return (
    <footer className="bg-ink border-t border-bg/10">
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 bg-accent rounded flex items-center justify-center">
                <span className="font-display font-900 text-white text-xs">AO</span>
              </div>
              <span className="font-display font-700 text-xl uppercase tracking-wider text-bg">
                Apply<span className="text-accent">OS</span>
              </span>
            </div>
            <p className="font-body text-xs text-bg/40 max-w-xs leading-relaxed">
              Autonomous job application agent. Browses. Scores. Applies. While you sleep.
            </p>
          </div>

          {/* Links */}
          <div className="flex flex-col sm:flex-row gap-8">
            <div>
              <div className="font-mono text-xs text-bg/30 uppercase tracking-widest mb-3">Product</div>
              <div className="flex flex-col gap-2">
                {["How It Works", "Features", "Tech Stack", "Compare"].map((l) => (
                  <a key={l} href="#" className="font-body text-sm text-bg/50 hover:text-bg transition-colors">
                    {l}
                  </a>
                ))}
              </div>
            </div>
            <div>
              <div className="font-mono text-xs text-bg/30 uppercase tracking-widest mb-3">Built with</div>
              <div className="flex flex-col gap-2">
                {["TinyFish API", "Gemini 2.0 Flash", "React + Vite", "Firebase"].map((l) => (
                  <span key={l} className="font-body text-sm text-bg/40">{l}</span>
                ))}
              </div>
            </div>
          </div>

          {/* Socials */}
          <div className="flex items-center gap-3">
            <a href="#" className="w-9 h-9 rounded-lg bg-bg/5 hover:bg-bg/10 border border-bg/10 flex items-center justify-center transition-all">
              <Github size={16} className="text-bg/60" />
            </a>
            <a href="#" className="w-9 h-9 rounded-lg bg-bg/5 hover:bg-bg/10 border border-bg/10 flex items-center justify-center transition-all">
              <Twitter size={16} className="text-bg/60" />
            </a>
          </div>
        </div>

        {/* Bottom */}
        <div className="border-t border-bg/10 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Zap size={12} className="text-accent" />
            <span className="font-mono text-xs text-bg/30">
              Built for TinyFish $2M Pre-Accelerator Hackathon · March 2026
            </span>
          </div>
          <div className="font-mono text-xs text-bg/20">
            © 2026 ApplyOS. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  )
}
