/**
 * Application log utility — persists saved/applied job history to localStorage.
 * Max 500 entries; deduplicates by URL; "applied" status takes priority over "saved".
 */

export interface LogEntry {
  url: string
  title: string
  company: string
  location: string
  salary: string
  score: number
  verdict: "apply" | "flag" | "skip"
  reason: string
  tags: string[]
  matching_skills: string[]
  missing_skills: string[]
  description: string
  status: "saved" | "applied"
  timestamp: string   // ISO 8601
  platform?: string
}

const KEY = "applyos_application_log"
const MAX_ENTRIES = 500

export function loadLog(): LogEntry[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveLog(entries: LogEntry[]): void {
  try {
    const trimmed = entries.slice(-MAX_ENTRIES)
    localStorage.setItem(KEY, JSON.stringify(trimmed))
  } catch {
    // Silently ignore storage errors (quota exceeded, etc.)
  }
}

export function logEntry(entry: LogEntry): void {
  const existing = loadLog()
  const idx = existing.findIndex(e => e.url === entry.url)
  if (idx >= 0) {
    // "applied" is a higher-priority status — never downgrade applied → saved
    if (entry.status === "applied" || existing[idx].status !== "applied") {
      existing[idx] = { ...existing[idx], ...entry }
    }
  } else {
    existing.push(entry)
  }
  saveLog(existing)
}

export function removeEntry(url: string): void {
  const existing = loadLog().filter(e => e.url !== url)
  saveLog(existing)
}

export function clearLog(): void {
  localStorage.removeItem(KEY)
}
