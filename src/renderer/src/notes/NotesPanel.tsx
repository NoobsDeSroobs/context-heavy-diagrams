import { useEffect, useRef, useState, type HTMLAttributes } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import NoteAnchor from './NoteAnchor'
import type { NoteSaveState } from './notesLabels'

export type NoteMode = 'edit' | 'preview'

interface NotesPanelProps {
  title: string
  content: string
  // Whether the edits are on disk yet.
  saveState: NoteSaveState
  onChange: (content: string) => void
  // Editing is over: the editor was left, closed or turned into the preview.
  onEditEnd?: () => void
  onClose: () => void
  // Given when the note can leave the dock, or go back to it.
  onUndock?: () => void
  onDock?: () => void
  // Edit or preview, when the caller keeps it (so it survives a move between dock and window).
  mode?: NoteMode
  onModeChange?: (mode: NoteMode) => void
  // What makes the toolbar the handle of a floating window.
  headerProps?: HTMLAttributes<HTMLDivElement>
}

const COMPONENTS = { a: NoteAnchor }

// One note, shown in the dock or in a floating window. Deliberately minimal
// formatting toolbar (bold/italic/heading/bullet), not a rich editor, per
// the brief's own framing: most substantial edits happen in an external
// editor, this is just enough to jot something down without leaving the app.
export default function NotesPanel({
  title,
  content,
  saveState,
  onChange,
  onEditEnd,
  onClose,
  onUndock,
  onDock,
  mode: givenMode,
  onModeChange,
  headerProps
}: NotesPanelProps): React.JSX.Element {
  const [ownMode, setOwnMode] = useState<NoteMode>('preview')
  const mode = givenMode ?? ownMode
  const setMode = onModeChange ?? setOwnMode
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const editEndRef = useRef(onEditEnd)
  useEffect(() => {
    editEndRef.current = onEditEnd
  })
  useEffect(() => {
    if (mode !== 'edit') return
    return () => editEndRef.current?.()
  }, [mode])

  const wrapSelection = (before: string, after: string = before): void => {
    const el = textareaRef.current
    if (!el) return
    const { selectionStart, selectionEnd, value } = el
    const selected = value.slice(selectionStart, selectionEnd)
    const next =
      value.slice(0, selectionStart) + before + selected + after + value.slice(selectionEnd)
    onChange(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(selectionStart + before.length, selectionEnd + before.length)
    })
  }

  const prefixLine = (prefix: string): void => {
    const el = textareaRef.current
    if (!el) return
    const { selectionStart, selectionEnd, value } = el
    const lineStart = value.lastIndexOf('\n', selectionStart - 1) + 1
    const next = value.slice(0, lineStart) + prefix + value.slice(lineStart)
    onChange(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(selectionStart + prefix.length, selectionEnd + prefix.length)
    })
  }

  return (
    <div
      className="notes-panel"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onEditEnd?.()
      }}
    >
      <div className="notes-panel-toolbar note-toolbar" {...headerProps}>
        <div className="note-name">
          <span className="notes-panel-title" title={title}>
            {title}
          </span>
          {saveState === 'unsaved' && (
            <span
              className="notes-panel-state notes-panel-state-unsaved"
              title="Your edits are kept while this note is closed, and written to the file when you save the diagram."
            >
              Unsaved
            </span>
          )}
          {saveState === 'saved' && (
            <span className="notes-panel-state" title="The note on disk is what you see here.">
              Saved
            </span>
          )}
        </div>
        <div className="note-actions">
          {mode === 'edit' && (
            <div className="notes-panel-format-buttons">
              <button type="button" title="Bold" onClick={() => wrapSelection('**')}>
                <strong>B</strong>
              </button>
              <button type="button" title="Italic" onClick={() => wrapSelection('_')}>
                <em>I</em>
              </button>
              <button type="button" title="Heading" onClick={() => prefixLine('# ')}>
                H
              </button>
              <button type="button" title="Bullet list" onClick={() => prefixLine('- ')}>
                •
              </button>
            </div>
          )}
          <div className="notes-panel-spacer" />
          <button type="button" onClick={() => setMode(mode === 'edit' ? 'preview' : 'edit')}>
            {mode === 'edit' ? 'Preview' : 'Edit'}
          </button>
          {onUndock && (
            <button type="button" title="Show this note in a window of its own" onClick={onUndock}>
              Undock
            </button>
          )}
          {onDock && (
            <button type="button" title="Put this note back in the side panel" onClick={onDock}>
              Dock
            </button>
          )}
          <button type="button" title="Close" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
      </div>
      <div className="notes-panel-body">
        {mode === 'edit' ? (
          <textarea
            ref={textareaRef}
            className="notes-panel-textarea"
            dir="auto"
            value={content}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Notes about this node — purpose, integration type, inputs/outputs, anything worth writing down."
          />
        ) : (
          <div className="notes-panel-preview" dir="auto">
            {/* remark-gfm: tables, strikethrough, task lists — react-markdown
                is CommonMark-only without it (see known-issues.md). */}
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
              {content}
            </ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  )
}
