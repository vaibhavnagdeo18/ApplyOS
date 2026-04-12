/**
 * CoverLetterModal — full-screen modal to view and edit a generated cover letter.
 * Opens from JobCard's "Edit" button. Changes stay in Dashboard state and are
 * optionally PATCHed to the backend session so they survive a re-poll.
 */
import { useState, useEffect } from "react"
import { X, Copy, Check, Save, Loader2, FileText } from "lucide-react"
import type { JobListing } from "@/components/JobCard"

interface CoverLetterModalProps {
  isOpen: boolean
  job: JobListing | null
  initialText: string
  saving: boolean
  onClose: () => void
  onSave: (text: string) => void
}

export function CoverLetterModal({
  isOpen,
  job,
  initialText,
  saving,
  onClose,
  onSave,
}: CoverLetterModalProps) {
  const [text, setText] = useState(initialText)
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState(false)

  // Sync text when a different job's letter is opened
  useEffect(() => {
    setText(initialText)
    setSaved(false)
  }, [initialText, isOpen])

  if (!isOpen || !job) return null

  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const handleSave = () => {
    onSave(text)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const isDirty = text !== initialText

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/80 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-surface border border-ink/15 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-ink/10">
          <div className="flex items-center gap-2.5">
            <FileText size={14} className="text-accent flex-shrink-0" />
            <div>
              <h2 className="font-display font-700 text-sm text-ink">{job.title}</h2>
              <p className="font-mono text-[11px] text-inkMuted/50 mt-0.5">{job.company}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-inkMuted/40 hover:text-inkMuted hover:bg-ink/5 transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        {/* Label */}
        <div className="px-5 pt-4 pb-1">
          <p className="font-mono text-[10px] uppercase tracking-widest text-inkMuted/40">
            Cover Letter — edit freely, then save or copy
          </p>
        </div>

        {/* Editable textarea */}
        <div className="flex-1 overflow-auto px-5 pb-2">
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            className="w-full h-full min-h-[320px] bg-bg border border-ink/10 rounded-xl p-4 font-body text-sm text-inkMuted/90 leading-relaxed resize-none focus:outline-none focus:border-accent/40 transition-colors"
            spellCheck
          />
        </div>

        {/* Character count */}
        <div className="px-5 pb-1">
          <p className="font-mono text-[9px] text-inkMuted/30 text-right">
            {text.length} chars
            {isDirty && <span className="text-accent/60 ml-2">· unsaved edits</span>}
          </p>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 p-5 pt-3 border-t border-ink/10">
          <button
            onClick={onClose}
            className="font-mono text-xs text-inkMuted/50 hover:text-inkMuted transition-colors"
          >
            Close
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-ink/15 text-inkMuted/70 text-xs font-mono hover:border-ink/30 hover:text-ink transition-colors"
            >
              {copied ? <Check size={11} className="text-green-400" /> : <Copy size={11} />}
              {copied ? "Copied!" : "Copy"}
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !isDirty}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-accent text-bg text-xs font-mono font-600 hover:bg-accent/90 transition-colors disabled:opacity-40"
            >
              {saving
                ? <Loader2 size={11} className="animate-spin" />
                : saved
                ? <Check size={11} />
                : <Save size={11} />}
              {saving ? "Saving…" : saved ? "Saved" : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
