import { useState } from "react"
import { getAuthHeaders } from "@/utils/firebase"
import { X, Pause, Play, Sliders } from "lucide-react"

export interface UserControls {
  confidence_threshold: number
  daily_limit: number
  blacklist_keywords: string[]
  blacklist_companies: string[]
  paused: boolean
  auto_apply: boolean
  require_cover_letter: boolean
}

export const DEFAULT_CONTROLS: UserControls = {
  confidence_threshold: 70,
  daily_limit: 10,
  blacklist_keywords: [],
  blacklist_companies: [],
  paused: false,
  auto_apply: false,
  require_cover_letter: true,
}

interface ControlsSidebarProps {
  controls: UserControls
  onSave: (c: UserControls) => void
  onClose: () => void
  apiBase: string
  userId: string
}

function TagInput({
  values,
  onChange,
  placeholder,
}: {
  values: string[]
  onChange: (v: string[]) => void
  placeholder: string
}) {
  const [input, setInput] = useState("")

  const add = () => {
    const v = input.trim()
    if (v && !values.includes(v)) onChange([...values, v])
    setInput("")
  }

  return (
    <div>
      <div className="flex gap-2 mb-2">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add() } }}
          placeholder={placeholder}
          className="flex-1 rounded-lg px-3 py-1.5 text-xs font-mono text-white/80 placeholder:text-white/20 focus:outline-none focus:border-[#FF5A1F]/50 transition-colors"
          style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
        />
        <button
          onClick={add}
          className="px-3 py-1.5 rounded-lg text-xs font-mono text-[#FF5A1F] transition-colors hover:bg-[#FF5A1F]/20"
          style={{ background: "rgba(255,90,31,0.1)", border: "1px solid rgba(255,90,31,0.2)" }}
        >
          Add
        </button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {values.map(v => (
            <span
              key={v}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono text-white/50"
              style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              {v}
              <button onClick={() => onChange(values.filter(x => x !== v))} className="hover:text-rose-400 transition-colors">
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export function ControlsSidebar({ controls: initial, onSave, onClose, apiBase, userId }: ControlsSidebarProps) {
  const [c, setC] = useState<UserControls>({ ...initial })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const update = <K extends keyof UserControls>(key: K, val: UserControls[K]) =>
    setC(prev => ({ ...prev, [key]: val }))

  const handleSave = async () => {
    setSaving(true)
    try {
      onSave(c)
      await fetch(`${apiBase}/api/profile/controls`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(await getAuthHeaders()),
        },
        body: JSON.stringify(c),
      })
    } catch {
      // Backend may not be running — controls saved in localStorage via onSave
    } finally {
      setSaving(false)
      setSaved(true)
      setTimeout(() => { setSaved(false); onClose() }, 800)
    }
  }

  const inputCls = "w-full rounded-lg px-3 py-2 text-sm font-mono text-white/80 placeholder:text-white/20 focus:outline-none focus:border-[#FF5A1F]/50 transition-colors"
  const inputStyle = { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }
  const labelCls = "font-mono text-[10px] uppercase tracking-widest text-white/35 block mb-2"

  return (
    <div
      className="fixed inset-y-0 right-0 w-80 z-50 overflow-y-auto"
      style={{ background: "#0a0a0a", borderLeft: "1px solid rgba(255,255,255,0.06)", boxShadow: "-20px 0 60px rgba(0,0,0,0.6)" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between p-4 sticky top-0 z-10"
        style={{ background: "#0a0a0a", borderBottom: "1px solid rgba(255,255,255,0.06)" }}
      >
        <div className="flex items-center gap-2">
          <Sliders size={14} className="text-[#FF5A1F]" />
          <span className="font-mono text-xs uppercase tracking-widest text-[#FF5A1F]">Controls</span>
        </div>
        <button onClick={onClose} className="text-white/30 hover:text-white/70 transition-colors">
          <X size={16} />
        </button>
      </div>

      {/* Pause banner */}
      {c.paused && (
        <div className="mx-4 mt-4 p-3 rounded-lg flex items-center gap-2" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)" }}>
          <Pause size={13} className="text-amber-400 flex-shrink-0" />
          <span className="font-mono text-xs text-amber-400">Agent is PAUSED</span>
        </div>
      )}

      <div className="p-4 space-y-6">
        {/* Pause / Resume */}
        <div>
          <label className={labelCls}>Agent State</label>
          <button
            onClick={() => update("paused", !c.paused)}
            className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-lg font-mono text-xs transition-all ${
              c.paused
                ? "bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20 border"
                : "border text-emerald-400 hover:bg-emerald-500/10"
            }`}
            style={!c.paused ? { background: "rgba(16,185,129,0.08)", borderColor: "rgba(16,185,129,0.25)" } : undefined}
          >
            {c.paused ? <><Play size={12} /> Resume Agent</> : <><Pause size={12} /> Pause Agent</>}
          </button>
        </div>

        {/* Confidence threshold */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className={labelCls.replace("block mb-2", "")}>Auto-Apply Threshold</label>
            <span className="font-mono text-xs text-[#FF5A1F]">{c.confidence_threshold}</span>
          </div>
          <input
            type="range" min={40} max={95} step={5}
            value={c.confidence_threshold}
            onChange={e => update("confidence_threshold", parseInt(e.target.value))}
            className="w-full accent-[#FF5A1F]"
          />
          <div className="flex justify-between font-mono text-[9px] text-white/25 mt-1">
            <span>40 (permissive)</span>
            <span>95 (strict)</span>
          </div>
        </div>

        {/* Daily limit */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className={labelCls.replace("block mb-2", "")}>Daily Limit</label>
            <span className="font-mono text-xs text-[#FF5A1F]">{c.daily_limit}</span>
          </div>
          <input
            type="range" min={1} max={50} step={1}
            value={c.daily_limit}
            onChange={e => update("daily_limit", parseInt(e.target.value))}
            className="w-full accent-[#FF5A1F]"
          />
          <div className="flex justify-between font-mono text-[9px] text-white/25 mt-1">
            <span>1</span>
            <span>50 / day</span>
          </div>
        </div>

        {/* Auto-apply toggle */}
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-xs text-white/70">Auto-Apply</p>
            <p className="font-mono text-[10px] text-white/30 mt-0.5">
              {c.auto_apply ? "Agent applies above threshold" : "All jobs go to flagged queue"}
            </p>
          </div>
          <button
            onClick={() => update("auto_apply", !c.auto_apply)}
            className="w-10 h-5 rounded-full transition-colors relative flex-shrink-0"
            style={{ background: c.auto_apply ? "#FF5A1F" : "rgba(255,255,255,0.1)" }}
          >
            <span
              className="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all"
              style={{ left: c.auto_apply ? "22px" : "2px" }}
            />
          </button>
        </div>

        {/* Cover letter toggle */}
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-xs text-white/70">Require Cover Letter</p>
            <p className="font-mono text-[10px] text-white/30 mt-0.5">Generate before applying</p>
          </div>
          <button
            onClick={() => update("require_cover_letter", !c.require_cover_letter)}
            className="w-10 h-5 rounded-full transition-colors relative flex-shrink-0"
            style={{ background: c.require_cover_letter ? "#FF5A1F" : "rgba(255,255,255,0.1)" }}
          >
            <span
              className="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all"
              style={{ left: c.require_cover_letter ? "22px" : "2px" }}
            />
          </button>
        </div>

        {/* Blacklisted keywords */}
        <div>
          <label className={labelCls}>Skip Jobs With Keywords</label>
          <TagInput values={c.blacklist_keywords} onChange={v => update("blacklist_keywords", v)} placeholder="e.g. senior, staff" />
        </div>

        {/* Blacklisted companies */}
        <div>
          <label className={labelCls}>Skip Companies</label>
          <TagInput values={c.blacklist_companies} onChange={v => update("blacklist_companies", v)} placeholder="e.g. Amazon" />
        </div>

        {/* Save */}
        <button
          onClick={handleSave}
          disabled={saving || saved}
          className="w-full py-3 rounded-xl font-mono text-sm font-semibold text-white transition-all disabled:opacity-80 hover:opacity-90"
          style={{
            background: saved
              ? "linear-gradient(135deg, #10b981, #34d399)"
              : "linear-gradient(135deg, #FF5A1F, #ff8a5c)",
            boxShadow: saved
              ? "0 0 20px rgba(16,185,129,0.25)"
              : "0 0 20px rgba(255,90,31,0.25)",
          }}
        >
          {saving ? "Saving..." : saved ? "Saved ✓" : "Save Controls"}
        </button>
      </div>
    </div>
  )
}
