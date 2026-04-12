import { useState, useEffect } from "react"
import { Menu, X } from "lucide-react"
import { useNavigate, useLocation } from "react-router-dom"
import { auth, onAuthStateChanged, signOut, type User } from "@/utils/firebase"

export function Navbar() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [user, setUser] = useState<User | null | "loading">("loading")
  const navigate = useNavigate()
  const location = useLocation()
  const isLanding = location.pathname === "/"

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => setUser(u))
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  const navBg = scrolled
    ? "bg-bg-darker/80 backdrop-blur-md border-b border-white/5"
    : "bg-transparent"

  const publicLinks = [
    { label: "Features", href: isLanding ? "#features" : "/#features" },
    { label: "How it Works", href: isLanding ? "#how-it-works" : "/#how-it-works" },
    { label: "Wall of Love", href: isLanding ? "#testimonials" : "/#testimonials" },
  ]

  const authedLinks = [
    { label: "Dashboard", href: "/dashboard" },
    { label: "Applications", href: "/applications" },
  ]

  const isAuthed = user !== "loading" && user !== null
  const links = isAuthed ? authedLinks : publicLinks

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 px-4 md:px-8 pt-4 transition-all duration-300 ${navBg}`}>
      {/* Desktop */}
      <div className="hidden md:grid items-center max-w-7xl mx-auto" style={{ gridTemplateColumns: "1fr auto 1fr" }}>
        {/* Logo — left edge */}
        <a href="/" className="flex items-center gap-0 justify-self-start">
          <span className="font-bold text-xl tracking-wider text-white">
            ApplyOS<span className="text-[#FF5A1F]">.</span>
          </span>
        </a>

        {/* Nav pills — true center */}
        <div className="flex items-center gap-1 bg-white/[0.04] border border-white/[0.08] rounded-full px-2 py-1.5 backdrop-blur-md">
          {links.map((l) => (
            <a
              key={l.label}
              href={l.href}
              className="px-4 py-1.5 rounded-full font-body text-sm text-white/65 hover:text-white/95 hover:bg-white/5 transition-all duration-150 whitespace-nowrap"
            >
              {l.label}
            </a>
          ))}
        </div>

        {/* CTA — right edge */}
        {isAuthed ? (
          <div className="flex items-center gap-3 justify-self-end">
            {user && "photoURL" in user && (user as User).photoURL ? (
              <img
                src={(user as User).photoURL!}
                alt="avatar"
                className="w-8 h-8 rounded-full border border-white/10"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#FF5A1F]/20 border border-[#FF5A1F]/30 flex items-center justify-center text-xs font-bold text-[#FF5A1F]">
                {user && "email" in user && (user as User).email
                  ? (user as User).email!.charAt(0).toUpperCase()
                  : "U"}
              </div>
            )}
            <button
              onClick={() => navigate("/upgrade")}
              className="px-4 py-1.5 rounded-full text-sm font-semibold text-white bg-gradient-to-r from-[#FF5A1F] to-[#ff8a5c] hover:opacity-90 transition-all duration-150 shadow-[0_0_16px_rgba(255,90,31,0.25)]"
            >
              Upgrade
            </button>
            <button
              onClick={() => signOut().then(() => navigate("/"))}
              className="px-4 py-1.5 rounded-full text-sm text-white/65 hover:text-white/95 border border-white/10 hover:bg-white/5 transition-all duration-150"
            >
              Sign out
            </button>
          </div>
        ) : (
          <a
            href="/signin"
            className="justify-self-end inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#FF5A1F] to-[#ff8a5c] px-5 py-2 text-sm font-semibold text-white transition-all hover:opacity-90 shadow-[0_0_20px_rgba(255,90,31,0.2)]"
          >
            Get Started Free
          </a>
        )}
      </div>

      {/* Mobile */}
      <div className="flex md:hidden items-center justify-between bg-white/[0.04] border border-white/[0.08] rounded-2xl px-4 py-2.5 backdrop-blur-md">
        <a href="/" className="flex items-center gap-0">
          <span className="font-bold text-lg tracking-wider text-white">
            ApplyOS<span className="text-[#FF5A1F]">.</span>
          </span>
        </a>
        <button className="text-white p-1" onClick={() => setOpen(!open)}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile dropdown */}
      {open && (
        <div className="md:hidden mt-2 bg-white/[0.04] border border-white/[0.08] rounded-2xl px-4 py-4 flex flex-col gap-2 backdrop-blur-md">
          {links.map((l) => (
            <a
              key={l.label}
              href={l.href}
              className="font-body text-sm text-white/65 hover:text-white/95 px-3 py-2 rounded-xl hover:bg-white/5 transition-colors"
              onClick={() => setOpen(false)}
            >
              {l.label}
            </a>
          ))}
          {isAuthed ? (
            <>
              <button
                className="w-full mt-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#FF5A1F] to-[#ff8a5c] hover:opacity-90 transition-all"
                onClick={() => { setOpen(false); navigate("/upgrade") }}
              >
                Upgrade
              </button>
              <button
                className="w-full px-4 py-2 rounded-xl text-sm text-white/65 hover:text-white border border-white/10 hover:bg-white/5 transition-all"
                onClick={() => { setOpen(false); signOut().then(() => navigate("/")) }}
              >
                Sign out
              </button>
            </>
          ) : (
            <a
              href="/signin"
              onClick={() => setOpen(false)}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF5A1F] to-[#ff8a5c] px-4 py-2.5 text-sm font-semibold text-white"
            >
              Get Started Free
            </a>
          )}
        </div>
      )}
    </nav>
  )
}
