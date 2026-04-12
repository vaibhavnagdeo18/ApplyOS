/**
 * 3-step onboarding flow:
 *   Step 1 — Set up your profile (name, skills, target roles)
 *   Step 2 — Upload your resume (parses + auto-fills profile)
 *   Step 3 — Run your first agent
 */
import { useState, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { User, Upload, Zap, Check, ChevronRight, Loader2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "http://localhost:8000"

const STEPS = [
  { id: 1, label: "Profile",  icon: User,   title: "Set up your profile",  desc: "Tell the agent who you are and what you're looking for." },
  { id: 2, label: "Resume",   icon: Upload, title: "Upload your resume",   desc: "We'll parse it and auto-fill your skills and experience." },
  { id: 3, label: "Launch",   icon: Zap,    title: "Run your first agent", desc: "Pick a platform and let ApplyOS start finding jobs for you." },
]

function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-2 mb-10">
      {STEPS.map((step, i) => {
        const Icon = step.icon
        const done = step.id < current
        const active = step.id === current
        return (
          <div key={step.id} className="flex items-center gap-2">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono transition-all ${
              done   ? "bg-green-500/15 text-green-400 border border-green-500/25" :
              active ? "bg-accent/15 text-accent border border-accent/30" :
                       "bg-surface text-inkMuted/40 border border-ink/10"
            }`}>
              {done ? <Check size={11} /> : <Icon size={11} />}
              <span>{step.label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <ChevronRight size={12} className="text-inkMuted/20" />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── Step 1: Profile form ──────────────────────────────────────────────────────

interface ProfileDraft {
  fullName: string
  skills: string
  targetRoles: string
  locations: string
  experienceLevel: string
}

function Step1Profile({ onNext }: { onNext: (draft: ProfileDraft) => void }) {
  const [draft, setDraft] = useState<ProfileDraft>({
    fullName: "",
    skills: "",
    targetRoles: "",
    locations: "Remote",
    experienceLevel: "entry",
  })

  const valid = draft.fullName.trim() && draft.skills.trim() && draft.targetRoles.trim()

  return (
    <div className="space-y-5">
      <div>
        <label className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
          Full Name
        </label>
        <input
          className="w-full bg-bg border border-ink/15 rounded-lg px-3 py-2.5 text-sm text-ink placeholder:text-inkMuted/30 focus:outline-none focus:border-accent/50"
          placeholder="e.g. Priya Sharma"
          value={draft.fullName}
          onChange={e => setDraft(p => ({ ...p, fullName: e.target.value }))}
        />
      </div>

      <div>
        <label className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
          Skills <span className="text-inkMuted/40">(comma-separated)</span>
        </label>
        <input
          className="w-full bg-bg border border-ink/15 rounded-lg px-3 py-2.5 text-sm text-ink placeholder:text-inkMuted/30 focus:outline-none focus:border-accent/50"
          placeholder="e.g. React, TypeScript, Python, Node.js"
          value={draft.skills}
          onChange={e => setDraft(p => ({ ...p, skills: e.target.value }))}
        />
      </div>

      <div>
        <label className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
          Target Roles <span className="text-inkMuted/40">(comma-separated)</span>
        </label>
        <input
          className="w-full bg-bg border border-ink/15 rounded-lg px-3 py-2.5 text-sm text-ink placeholder:text-inkMuted/30 focus:outline-none focus:border-accent/50"
          placeholder="e.g. Frontend Engineer, Full Stack Intern"
          value={draft.targetRoles}
          onChange={e => setDraft(p => ({ ...p, targetRoles: e.target.value }))}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
            Preferred Locations
          </label>
          <input
            className="w-full bg-bg border border-ink/15 rounded-lg px-3 py-2.5 text-sm text-ink placeholder:text-inkMuted/30 focus:outline-none focus:border-accent/50"
            placeholder="Remote, Bangalore"
            value={draft.locations}
            onChange={e => setDraft(p => ({ ...p, locations: e.target.value }))}
          />
        </div>
        <div>
          <label className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/60 block mb-1.5">
            Experience Level
          </label>
          <select
            className="w-full bg-bg border border-ink/15 rounded-lg px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-accent/50"
            value={draft.experienceLevel}
            onChange={e => setDraft(p => ({ ...p, experienceLevel: e.target.value }))}
          >
            <option value="entry">Entry / Intern</option>
            <option value="junior">Junior (0–2 yrs)</option>
            <option value="mid">Mid (2–5 yrs)</option>
            <option value="senior">Senior (5+ yrs)</option>
          </select>
        </div>
      </div>

      <Button
        disabled={!valid}
        onClick={() => onNext(draft)}
        className="w-full"
      >
        Continue to Resume <ChevronRight size={14} />
      </Button>

      <p className="text-center font-mono text-[10px] text-inkMuted/40">
        Already have a profile?{" "}
        <a href="/profile/setup" className="text-accent hover:underline">Go to full setup</a>
      </p>
    </div>
  )
}

// ── Step 2: Resume upload ─────────────────────────────────────────────────────

function Step2Resume({ onNext, onSkip }: { onNext: (text: string) => void; onSkip: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile]       = useState<File | null>(null)
  const [parsing, setParsing] = useState(false)
  const [error, setError]     = useState<string | null>(null)
  const [done, setDone]       = useState(false)
  const userId = localStorage.getItem("applyos_user_id") || "anonymous"

  const handleFile = (f: File) => {
    setFile(f)
    setError(null)
    setDone(false)
  }

  const handleUpload = async () => {
    if (!file) return
    setParsing(true)
    setError(null)
    try {
      // 1. Parse resume text + extract profile
      const formData = new FormData()
      formData.append("file", file)
      const parseRes = await fetch(`${API_BASE}/api/parse-resume`, {
        method: "POST",
        headers: { "X-User-Id": userId },
        body: formData,
      })
      if (!parseRes.ok) {
        const err = await parseRes.json().catch(() => ({}))
        throw new Error(err.detail || "Failed to parse resume")
      }
      const { profile } = await parseRes.json()

      // 2. Upload raw file for TinyFish auto-fill
      const uploadForm = new FormData()
      uploadForm.append("file", file)
      await fetch(`${API_BASE}/api/upload-resume`, {
        method: "POST",
        headers: { "X-User-Id": userId },
        body: uploadForm,
      }).catch(() => {}) // non-fatal

      // 3. Merge parsed profile into localStorage
      const existing = JSON.parse(localStorage.getItem("applyos_profile") || "{}")
      const merged = { ...existing, ...profile }
      localStorage.setItem("applyos_profile", JSON.stringify(merged))

      setDone(true)
      setTimeout(() => onNext(profile?.resumeSummary || ""), 800)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed")
    } finally {
      setParsing(false)
    }
  }

  return (
    <div className="space-y-5">
      <div
        onClick={() => fileRef.current?.click()}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f) }}
        className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
          file ? "border-accent/40 bg-accent/5" : "border-ink/15 hover:border-ink/30"
        }`}
      >
        <Upload size={24} className="mx-auto mb-3 text-inkMuted/40" />
        {file ? (
          <p className="font-mono text-sm text-accent">{file.name}</p>
        ) : (
          <>
            <p className="text-sm text-ink/80 mb-1">Drop your resume here or click to browse</p>
            <p className="font-mono text-[10px] text-inkMuted/40">PDF, DOCX, or TXT — max 6 MB</p>
          </>
        )}
        <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden"
          onChange={e => { if (e.target.files?.[0]) handleFile(e.target.files[0]) }} />
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/8 border border-red-500/20 text-red-400 text-xs">
          <AlertCircle size={13} /> {error}
        </div>
      )}

      {done && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/8 border border-green-500/20 text-green-400 text-xs">
          <Check size={13} /> Resume parsed and saved!
        </div>
      )}

      <Button
        disabled={!file || parsing || done}
        onClick={handleUpload}
        className="w-full"
      >
        {parsing ? <><Loader2 size={14} className="animate-spin mr-2" />Parsing resume…</> : "Parse & Continue"}
        {!parsing && <ChevronRight size={14} />}
      </Button>

      <button
        onClick={onSkip}
        className="w-full text-center font-mono text-[11px] text-inkMuted/40 hover:text-inkMuted/70 transition-colors"
      >
        Skip for now — I'll add skills manually
      </button>
    </div>
  )
}

// ── Step 3: Launch ────────────────────────────────────────────────────────────

const PLATFORMS = [
  { value: "internshala", label: "Internshala" },
  { value: "ycombinator", label: "Y Combinator" },
  { value: "wellfound",   label: "Wellfound" },
  { value: "google",      label: "Google Jobs" },
]

function Step3Launch({ profileName }: { profileName: string }) {
  const navigate = useNavigate()
  const profile = JSON.parse(localStorage.getItem("applyos_profile") || "{}")
  const [platform, setPlatform] = useState("internshala")

  return (
    <div className="space-y-6">
      <div className="p-4 bg-green-500/5 border border-green-500/15 rounded-xl">
        <p className="font-mono text-[10px] uppercase tracking-widest text-green-400/70 mb-1">Ready</p>
        <p className="text-sm text-ink/80">
          Profile set up for <strong>{profileName || profile?.fullName || "you"}</strong>.
          {profile?.skills?.length ? ` ${profile.skills.length} skills detected.` : ""}
          {profile?.targetRoles?.length ? ` Targeting: ${(profile.targetRoles as string[]).slice(0, 2).join(", ")}.` : ""}
        </p>
      </div>

      <div>
        <label className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/60 block mb-2">
          Start with platform
        </label>
        <div className="grid grid-cols-2 gap-2">
          {PLATFORMS.map(p => (
            <button
              key={p.value}
              onClick={() => setPlatform(p.value)}
              className={`p-3 rounded-lg border text-sm font-mono text-left transition-all ${
                platform === p.value
                  ? "border-accent/40 bg-accent/8 text-accent"
                  : "border-ink/10 bg-surface text-inkMuted/60 hover:border-ink/25"
              }`}
            >
              {platform === p.value && <Check size={10} className="inline mr-1" />}
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <Button
        onClick={() => navigate(`/dashboard?platform=${platform}`)}
        className="w-full"
      >
        <Zap size={14} /> Launch Agent
      </Button>

      <p className="text-center font-mono text-[10px] text-inkMuted/40">
        You can change platform, query, and controls in the dashboard at any time.
      </p>
    </div>
  )
}

// ── Main Onboarding page ──────────────────────────────────────────────────────

export default function Onboarding() {
  const [step, setStep] = useState(1)
  const [profileName, setProfileName] = useState("")

  const handleStep1 = (draft: ProfileDraft) => {
    // Save quick profile to localStorage
    const skills     = draft.skills.split(",").map(s => s.trim()).filter(Boolean)
    const roles      = draft.targetRoles.split(",").map(s => s.trim()).filter(Boolean)
    const locations  = draft.locations.split(",").map(s => s.trim()).filter(Boolean)

    const existing = JSON.parse(localStorage.getItem("applyos_profile") || "{}")
    const updated  = {
      ...existing,
      fullName:        draft.fullName,
      skills:          skills,
      targetRoles:     roles,
      locations:       locations,
      experienceLevel: draft.experienceLevel,
    }
    localStorage.setItem("applyos_profile", JSON.stringify(updated))
    setProfileName(draft.fullName)
    setStep(2)
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        {/* Logo */}
        <div className="mb-8 text-center">
          <span className="font-display font-800 text-xl text-ink tracking-tight">
            Apply<span className="text-accent">OS</span>
          </span>
          <p className="font-mono text-[10px] text-inkMuted/40 mt-1 uppercase tracking-widest">
            Setup — {step} of 3
          </p>
        </div>

        <StepIndicator current={step} />

        <div className="bg-surface border border-ink/10 rounded-2xl p-6">
          {/* Step header */}
          <div className="mb-6">
            <h2 className="font-display font-700 text-lg text-ink">
              {STEPS[step - 1].title}
            </h2>
            <p className="font-mono text-xs text-inkMuted/60 mt-1">
              {STEPS[step - 1].desc}
            </p>
          </div>

          {step === 1 && <Step1Profile onNext={handleStep1} />}
          {step === 2 && (
            <Step2Resume
              onNext={() => setStep(3)}
              onSkip={() => setStep(3)}
            />
          )}
          {step === 3 && <Step3Launch profileName={profileName} />}
        </div>
      </div>
    </div>
  )
}
