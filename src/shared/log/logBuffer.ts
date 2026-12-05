import { scrubText } from './scrub.ts'

export type LogLevel = 'debug' | 'info' | 'warn' | 'error'
export type LogSource = 'main' | 'window'

export interface LogEntry {
  id: number
  time: number
  level: LogLevel
  source: LogSource
  message: string
  // What a person can do about it. Written by us, never taken from the failure itself.
  hint?: string
  // The same entry again and again counts up instead of filling the list.
  count: number
}

const RANK: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 }

export const LOG_CAPACITY = 500

// The app's debug log: a ring of recent entries, in memory only, and never written anywhere (the
// maintainer's rule: nothing in it may outlive the process). Everything that goes in is scrubbed
// first. Warnings and errors only, unless a lower level is asked for.
export interface LogBuffer {
  add(level: LogLevel, source: LogSource, message: string, hint?: string): LogEntry | null
  entries(): LogEntry[]
  clear(): void
}

export function createLogBuffer(
  options: { capacity?: number; minLevel?: LogLevel; now?: () => number } = {}
): LogBuffer {
  const capacity = options.capacity ?? LOG_CAPACITY
  const minLevel = options.minLevel ?? 'warn'
  const now = options.now ?? Date.now
  let list: LogEntry[] = []
  let nextId = 1

  return {
    add(level, source, message, hint) {
      if (RANK[level] < RANK[minLevel]) return null
      const text = scrubText(message)
      const advice = hint ? scrubText(hint) : undefined
      const last = list[list.length - 1]
      if (
        last &&
        last.level === level &&
        last.source === source &&
        last.message === text &&
        last.hint === advice
      ) {
        last.count += 1
        last.time = now()
        return { ...last }
      }
      const entry: LogEntry = {
        id: nextId++,
        time: now(),
        level,
        source,
        message: text,
        ...(advice ? { hint: advice } : {}),
        count: 1
      }
      list.push(entry)
      if (list.length > capacity) list = list.slice(list.length - capacity)
      return { ...entry }
    },
    entries: () => list.map((entry) => ({ ...entry })),
    clear() {
      list = []
    }
  }
}

// An entry the window has not seen, added; one it has (the same id, counted up), replaced.
export function upsertEntry(list: LogEntry[], entry: LogEntry): LogEntry[] {
  const at = list.findIndex((existing) => existing.id === entry.id)
  const next = at < 0 ? [...list, entry] : list.map((e, i) => (i === at ? entry : e))
  return next.length > LOG_CAPACITY ? next.slice(next.length - LOG_CAPACITY) : next
}

const pad = (n: number): string => String(n).padStart(2, '0')

// UTC and fixed width, so a pasted log reads the same wherever it was made.
export function formatTime(time: number): string {
  const d = new Date(time)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}Z`
}

// The text the Copy button puts on the clipboard.
export function formatLog(entries: LogEntry[], header: string): string {
  const lines = [header]
  for (const entry of entries) {
    const times = entry.count > 1 ? ` (x${entry.count}, latest)` : ''
    lines.push(
      `${formatTime(entry.time)} ${entry.level.toUpperCase().padEnd(5)} [${entry.source}] ${entry.message.replace(/\n/g, '\n    ')}${times}`
    )
    if (entry.hint) lines.push(`    What to do: ${entry.hint}`)
  }
  return lines.join('\n')
}
