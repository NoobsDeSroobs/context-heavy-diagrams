import { useEffect, useRef, useState } from 'react'
import { formatLog, upsertEntry, type LogEntry } from '@shared/log/logBuffer'

interface DebugLogDialogProps {
  onClose: () => void
}

// Help -> Debug log: what went wrong since the app started, with what to do about it, so a person
// who is not at a terminal can still see it and hand it to someone. The shell is the shortcuts
// window's. The list lives in main, in memory only; this window only shows and copies it.
export default function DebugLogDialog({ onClose }: DebugLogDialogProps): React.JSX.Element {
  const [entries, setEntries] = useState<LogEntry[] | null>(null)
  const [copied, setCopied] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let open = true
    // An entry can arrive before the list does; the list then gets it added over, not lost.
    const offEntry = window.api.onLogEntry((entry) =>
      setEntries((current) => upsertEntry(current ?? [], entry))
    )
    const offCleared = window.api.onLogCleared(() => setEntries([]))
    window.api.listLog().then((list) => {
      if (open) setEntries((current) => (current ?? []).reduce(upsertEntry, list))
    })
    return () => {
      open = false
      offEntry()
      offCleared()
    }
  }, [])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      if (dialogRef.current && !dialogRef.current.contains(event.target as Node)) onClose()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  // The newest entry is the one at the bottom, and in view.
  useEffect(() => {
    const body = bodyRef.current
    if (body) body.scrollTop = body.scrollHeight
  }, [entries])

  const copy = async (): Promise<void> => {
    const version = await window.api.getAppVersion()
    const header = `Context-Heavy Diagrams ${version}, ${window.api.platform}`
    window.api.copyToClipboard(formatLog(entries ?? [], header))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const list = entries ?? []

  return (
    <div className="about-dialog-overlay">
      <div ref={dialogRef} className="about-dialog shortcuts-dialog">
        <div className="about-dialog-toolbar">
          <span className="about-dialog-title">Debug log</span>
          <button type="button" disabled={list.length === 0} onClick={() => void copy()}>
            {copied ? 'Copied' : 'Copy log'}
          </button>
          <button
            type="button"
            disabled={list.length === 0}
            onClick={() => void window.api.clearLog()}
          >
            Clear
          </button>
          <button type="button" title="Close" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <p className="debug-log-notice">
          The warnings and errors of this session, with what to do about them. The list is kept in
          memory only: it is never written to a file or sent anywhere, and it is gone when you close
          the app. It should be safe to share, but check it before you paste it anywhere.
        </p>
        <div ref={bodyRef} className="shortcuts-dialog-body debug-log-body">
          {entries !== null && list.length === 0 && (
            <p className="shortcuts-dialog-empty">Nothing has gone wrong since the app started.</p>
          )}
          {list.map((entry) => (
            <div key={entry.id} className={`debug-log-entry debug-log-${entry.level}`}>
              <div className="debug-log-head">
                <span className="debug-log-level">{entry.level}</span>
                <span className="debug-log-time">{new Date(entry.time).toLocaleTimeString()}</span>
                {entry.count > 1 && <span className="debug-log-count">×{entry.count}</span>}
              </div>
              <div className="debug-log-message">{entry.message}</div>
              {entry.hint && (
                <div className="debug-log-hint">
                  <strong>What to do:</strong> {entry.hint}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
