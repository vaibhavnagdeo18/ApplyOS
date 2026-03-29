import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Menu, X } from "lucide-react"
import { useNavigate, useLocation } from "react-router-dom"

export function Navbar() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const links = ["How It Works", "Features", "Compare", "Live Agent", "Applications"]

  function getLinkHref(l: string) {
    const isLiveAgent = l === "Live Agent"
    const isApplications = l === "Applications"
    if (isLiveAgent) return "/dashboard"
    if (isApplications) return "/applications"
    const hash = `#${l.toLowerCase().replace(/\s+/g, "-")}`
    return location.pathname === "/" ? hash : `/${hash}`
  }

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 px-6 pt-4">
      {/* Desktop layout: logo | pill nav | CTA */}
      <div className="hidden md:flex items-center justify-between max-w-7xl mx-auto">
        {/* Logo */}
        <a href="/" className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 bg-accent rounded flex items-center justify-center">
            <span className="font-display font-900 text-white text-xs tracking-wider">AO</span>
          </div>
          <span className="font-display font-700 text-xl tracking-wider uppercase text-ink">
            Apply<span className="text-accent">OS</span>
          </span>
        </a>

        {/* Centered pill navigation */}
        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-full px-2 py-1.5 shadow-sm">
          {links.map((l) => (
            <a
              key={l}
              href={getLinkHref(l)}
              className="px-4 py-1.5 rounded-full font-body text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-all duration-150 whitespace-nowrap"
            >
              {l}
            </a>
          ))}
        </div>

        {/* CTA */}
        <Button size="sm" onClick={() => navigate("/profile/setup")} className="shrink-0">
          Get Started →
        </Button>
      </div>

      {/* Mobile layout */}
      <div className="flex md:hidden items-center justify-between bg-white border border-gray-200 rounded-2xl px-4 py-2.5 shadow-sm">
        <a href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 bg-accent rounded flex items-center justify-center">
            <span className="font-display font-900 text-white text-[10px] tracking-wider">AO</span>
          </div>
          <span className="font-display font-700 text-lg tracking-wider uppercase text-ink">
            Apply<span className="text-accent">OS</span>
          </span>
        </a>
        <button className="text-ink p-1" onClick={() => setOpen(!open)}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile dropdown */}
      {open && (
        <div className="md:hidden mt-2 bg-white border border-gray-200 rounded-2xl px-4 py-4 flex flex-col gap-2 shadow-md">
          {links.map((l) => (
            <a
              key={l}
              href={getLinkHref(l)}
              className="font-body text-sm text-gray-600 hover:text-gray-900 px-3 py-2 rounded-xl hover:bg-gray-100 transition-colors"
              onClick={() => setOpen(false)}
            >
              {l}
            </a>
          ))}
          <Button size="sm" className="w-full mt-2" onClick={() => { setOpen(false); navigate("/profile/setup"); }}>
            Get Started →
          </Button>
        </div>
      )}
    </nav>
  )
}
