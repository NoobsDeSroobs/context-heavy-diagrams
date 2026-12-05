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

// Entries that follow each other within this long belong to one incident: one failure usually
// writes several lines (a refused request, the page's error about it, the rejected promise).
export const INCIDENT_GAP_MS = 2000

// The entries in groups, oldest first. Times only go forward in the list: the one entry that can
// change is the last, and it takes the newest time.
export function groupIncidents(entries: LogEntry[]): LogEntry[][] {
  const groups: LogEntry[][] = []
  for (const entry of entries) {
    const group = groups[groups.length - 1]
    const previous = group?.[group.length - 1]
    if (group && previous && entry.time - previous.time <= INCIDENT_GAP_MS) group.push(entry)
    else groups.push([entry])
  }
  return groups
}

// The text the Copy button puts on the clipboard. An incident and its entries are numbered (3, 3.1,
// 3.2) so a person can point at one line of a pasted log.
export function formatLog(entries: LogEntry[], header: string): string {
  const lines = [header]
  groupIncidents(entries).forEach((group, g) => {
    lines.push('', `Incident ${g + 1}`)
    group.forEach((entry, i) => {
      const number = `${g + 1}.${i + 1}`
      const times = entry.count > 1 ? ` (x${entry.count}, latest)` : ''
      const indent = ' '.repeat(number.length + 1)
      lines.push(
        `${number} ${formatTime(entry.time)} ${entry.level.toUpperCase().padEnd(5)} [${entry.source}] ${entry.message.replace(/\n/g, `\n${indent}`)}${times}`
      )
      if (entry.hint) lines.push(`${indent}What to do: ${entry.hint}`)
    })
  })
  return lines.join('\n')
}
