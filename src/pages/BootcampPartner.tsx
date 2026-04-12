/**
 * Bootcamp Partnership — LOI (Letter of Intent) intake page.
 * Route: /b2b
 *
 * Coding bootcamps apply here for free-tier access for their cohorts.
 * Submissions POST to /api/b2b/loi and are reviewed manually.
 */
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Navbar } from "@/components/sections/Navbar"
import { ArrowLeft, CheckCircle, Loader2, GraduationCap, Users, Zap } from "lucide-react"
import { Button } from "@/components/ui/button"

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:8000"

interface FormState {
  bootcamp_name: string
  contact_name: string
  email: string
  cohort_size: string
  website: string
  notes: string
}

const EMPTY: FormState = {
  bootcamp_name: "",
  contact_name:  "",
  email:         "",
  cohort_size:   "",
  website:       "",
  notes:         "",
}

export default function BootcampPartner() {
  const navigate  = useNavigate()
  const [form, setForm]       = useState<FormState>(EMPTY)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted]   = useState(false)
  const [error, setError]     = useState<string | null>(null)

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const cohort = parseInt(form.cohort_size, 10)
    if (!form.bootcamp_name.trim() || !form.contact_name.trim() || !form.email.trim()) {
      setError("Bootcamp name, contact name, and email are required.")
      return
    }
    if (!form.email.includes("@")) {
      setError("Please enter a valid email address.")
      return
    }
    if (!cohort || cohort < 1) {
      setError("Cohort size must be a positive number.")
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch(`${API_BASE}/api/b2b/loi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bootcamp_name: form.bootcamp_name.trim(),
          contact_name:  form.contact_name.trim(),
          email:         form.email.trim(),
          cohort_size:   cohort,
          website:       form.website.trim(),
          notes:         form.notes.trim(),
        }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.detail || `HTTP ${res.status}`)
      }
      setSubmitted(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed — please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <div className="max-w-2xl mx-auto px-6 pt-24 pb-20">

        {/* Back nav */}
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-1.5 font-mono text-xs text-inkMuted/50 hover:text-ink transition-colors mb-8"
        >
          <ArrowLeft size={11} /> Home
        </button>

        {/* Header */}
        <div className="mb-10">
          <div className="font-mono text-[10px] uppercase tracking-widest text-accent/70 mb-2">
            // Partner Program
          </div>
          <h1 className="font-display font-900 text-4xl uppercase text-ink mb-3">
            Bootcamp Partnership
          </h1>
          <p className="font-body text-sm text-inkMuted/70 leading-relaxed">
            Give your students free access to ApplyOS — the AI agent that applies to jobs autonomously.
            We partner with coding bootcamps, career accelerators, and placement programs.
          </p>
        </div>

        {/* Value props */}
        <div className="grid grid-cols-3 gap-3 mb-10">
          {[
            { icon: <GraduationCap size={14} />, label: "Free for cohorts", sub: "Up to 50 students" },
            { icon: <Users size={14} />,         label: "Admin dashboard", sub: "Track placements" },
            { icon: <Zap size={14} />,           label: "White-label ready", sub: "Your branding" },
          ].map(({ icon, label, sub }) => (
            <div key={label} className="bg-surface border border-ink/10 rounded-xl p-4 text-center">
              <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-2 text-accent">
                {icon}
              </div>
              <p className="font-display font-700 text-xs text-ink">{label}</p>
              <p className="font-mono text-[10px] text-inkMuted/50 mt-0.5">{sub}</p>
            </div>
          ))}
        </div>

        {submitted ? (
          /* ── Success state ── */
          <div className="bg-green-500/5 border border-green-500/20 rounded-2xl p-8 text-center">
            <CheckCircle size={32} className="text-green-400 mx-auto mb-4" />
            <h2 className="font-display font-700 text-xl text-ink mb-2">Application received!</h2>
            <p className="font-body text-sm text-inkMuted/70 mb-6">
              We'll review your submission and reach out within 48 hours.
            </p>
            <Button variant="outline" size="sm" onClick={() => navigate("/")} className="border-ink/20 text-ink">
              Back to Home
            </Button>
          </div>
        ) : (
          /* ── LOI Form ── */
          <form onSubmit={handleSubmit} className="bg-surface border border-ink/10 rounded-2xl p-6 space-y-5">
            <h2 className="font-display font-700 text-base uppercase tracking-wide text-ink">
              Letter of Intent
            </h2>

            {/* Bootcamp name */}
            <div>
              <label className="font-mono text-[11px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
                Bootcamp / Program Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={form.bootcamp_name}
                onChange={set("bootcamp_name")}
                placeholder="e.g. Full Stack Academy, Masai School"
                className="w-full rounded-lg bg-bg border border-ink/15 px-4 h-10 font-body text-sm text-ink focus:outline-none focus:border-accent transition-colors"
                required
              />
            </div>

            {/* Contact name */}
            <div>
              <label className="font-mono text-[11px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
                Contact Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={form.contact_name}
                onChange={set("contact_name")}
                placeholder="Your name"
                className="w-full rounded-lg bg-bg border border-ink/15 px-4 h-10 font-body text-sm text-ink focus:outline-none focus:border-accent transition-colors"
                required
              />
            </div>

            {/* Email */}
            <div>
              <label className="font-mono text-[11px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
                Work Email <span className="text-red-400">*</span>
              </label>
              <input
                type="email"
                value={form.email}
                onChange={set("email")}
                placeholder="you@bootcamp.com"
                className="w-full rounded-lg bg-bg border border-ink/15 px-4 h-10 font-body text-sm text-ink focus:outline-none focus:border-accent transition-colors"
                required
              />
            </div>

            {/* Cohort size + Website (2 col) */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="font-mono text-[11px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
                  Cohort Size <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.cohort_size}
                  onChange={set("cohort_size")}
                  placeholder="e.g. 40"
                  className="w-full rounded-lg bg-bg border border-ink/15 px-4 h-10 font-body text-sm text-ink focus:outline-none focus:border-accent transition-colors"
                  required
                />
              </div>
              <div>
                <label className="font-mono text-[11px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
                  Website
                </label>
                <input
                  type="url"
                  value={form.website}
                  onChange={set("website")}
                  placeholder="https://yourbootcamp.com"
                  className="w-full rounded-lg bg-bg border border-ink/15 px-4 h-10 font-body text-sm text-ink focus:outline-none focus:border-accent transition-colors"
                />
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="font-mono text-[11px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
                Notes / What you're looking for
              </label>
              <textarea
                value={form.notes}
                onChange={set("notes")}
                rows={4}
                placeholder="Tell us about your program, placement goals, and how ApplyOS can help your students."
                className="w-full rounded-lg bg-bg border border-ink/15 px-4 py-3 font-body text-sm text-ink focus:outline-none focus:border-accent transition-colors resize-none"
              />
            </div>

            {/* Error */}
            {error && (
              <p className="font-mono text-xs text-red-400 bg-red-500/5 border border-red-500/20 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <Button type="submit" disabled={submitting} className="w-full h-11">
              {submitting
                ? <><Loader2 size={14} className="mr-2 animate-spin" /> Submitting…</>
                : "Submit Letter of Intent"}
            </Button>

            <p className="font-mono text-[10px] text-inkMuted/40 text-center">
              We review all applications within 48 hours and will email you at the address above.
            </p>
          </form>
        )}
      </div>
    </div>
  )
}
