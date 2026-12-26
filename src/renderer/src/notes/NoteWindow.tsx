import { useRef, type ComponentProps } from 'react'
import { useFloatingFrame, type FrameRect } from '../ui/useFloatingFrame'
import { useFlash } from './useFlash'
import NotesPanel from './NotesPanel'

type NoteProps = Omit<ComponentProps<typeof NotesPanel>, 'headerProps' | 'onUndock'>

interface NoteWindowProps extends NoteProps {
  rect: FrameRect
  zIndex: number
  // Counts the times the window was asked for while open; each draws the eye to it.
  flash: number
  onRectChange: (rect: FrameRect) => void
  onRaise: () => void
}

const MIN = { width: 260, height: 160 }

// A note in a floating window over the canvas. Session state only: where it is goes when it closes.
export default function NoteWindow({
  rect,
  zIndex,
  flash,
  onRectChange,
  onRaise,
  ...note
}: NoteWindowProps): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useFlash(ref, flash)
  const { headerProps, resizeProps } = useFloatingFrame(rect, onRectChange, MIN)
  return (
    <div
      ref={ref}
      className="note-window nodrag nopan nowheel"
      role="dialog"
      aria-label={`Note: ${note.title}`}
      style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height, zIndex }}
      onPointerDownCapture={onRaise}
      onKeyDown={(event) => {
        // Escape in this window closes it, not whatever the canvas would close first.
        if (event.key !== 'Escape') return
        event.stopPropagation()
        note.onClose()
      }}
    >
      <NotesPanel {...note} headerProps={headerProps} />
      <div className="note-window-resize" title="Resize" {...resizeProps} />
    </div>
  )
}
