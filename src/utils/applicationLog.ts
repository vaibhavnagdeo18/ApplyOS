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
  outcome?: "interview" | "offer" | "rejected" | "ghosted" | "no_response"
  outcome_logged_at?: string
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
    // localStorage quota exceeded — data is device-specific and may be lost.
    // NOTE: This history is stored only in this browser. Clearing browser data,
    // switching devices, or incognito mode will lose all job history.
    console.warn(
      "[ApplyOS] Could not save job history — localStorage quota exceeded. " +
      "Your application history is stored only in this browser and will be lost if you clear browser data."
    )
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
