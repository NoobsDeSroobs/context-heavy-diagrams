import { useEffect, useRef } from 'react'
import { editNote, newNoteShadow, type NoteShadow } from '@shared/document/documentSave'
import type { DiagramStore, NoteStep } from '../canvas/diagramStore'
import { useEventCallback } from '../canvas/useEventCallback'

export interface NoteHistory {
  edit: (nodeId: string, content: string) => void
  // The editing session is over: what is typed next is a step of its own.
  end: () => void
  // Another diagram was opened.
  forget: () => void
}

type Shadows = Record<string, NoteShadow>

// The step being typed into: it is in the history from the first keystroke, and the text it ends
// on follows.
interface Session {
  note: NoteStep
  point: number
  drop: () => void
}

// Note text in the undo history. The text lives in the note's unsaved copy, beside the diagram, so
// its steps carry their own way back and forth. Undo puts text back and leaves what is known about
// the file alone, so that a save still sees a change made outside (ADR 0040).
export function useNoteHistory(
  store: DiagramStore,
  noteShadows: Shadows,
  setNoteShadows: React.Dispatch<React.SetStateAction<Shadows>>,
  // A step or a reload changed a note: show which element it belongs to. `byStep` tells undo and
  // redo from text that has just been read.
  changed: (nodeId: string, reloaded: boolean, byStep: boolean) => void
): NoteHistory {
  // The last copy of each note, kept after a clean one is let go: a step needs it to act on.
  const known = useRef<Shadows>({})
  const session = useRef<Session | null>(null)

  const put = useEventCallback(
    (nodeId: string, to: (copy: NoteShadow) => NoteShadow, reloaded: boolean): void => {
      const copy = known.current[nodeId]
      if (!copy) return
      const path: unknown = store.get().nodes.find((n) => n.id === nodeId)?.data.notes
      const linked = typeof path === 'string'
      // The element has lost its link to the file: a copy left here would link it again at the
      // next save.
      if (!linked && copy.originalPath !== null) {
        setNoteShadows((prev) => {
          const next = { ...prev }
          delete next[nodeId]
          return next
        })
        return
      }
      // A save may have renamed the file since.
      const next = to(linked && copy.originalPath !== null ? { ...copy, originalPath: path } : copy)
      known.current[nodeId] = next
      setNoteShadows((prev) => ({ ...prev, [nodeId]: next }))
      changed(nodeId, reloaded, true)
    }
  )

  const end = useEventCallback((): void => {
    session.current = null
  })

  const currentPoint = (): number => {
    const { list, current } = store.versions()
    return list[current].point
  }

  const edit = useEventCallback((nodeId: string, content: string): void => {
    const copy = noteShadows[nodeId] ?? newNoteShadow(nodeId)
    const typed = editNote(copy, content)
    if (typed.content === copy.content) return
    known.current[nodeId] = typed
    setNoteShadows((prev) => ({
      ...prev,
      [nodeId]: editNote(prev[nodeId] ?? newNoteShadow(nodeId), content)
    }))
    // Anything else done since the last keystroke ends the session too.
    const open = session.current
    if (open && open.note.nodeId === nodeId && open.point === currentPoint()) {
      open.note.after = typed.content
      // Back where it started: there is nothing to undo.
      if (typed.content === open.note.before) {
        open.drop()
        session.current = null
      }
      return
    }
    const note: NoteStep = {
      nodeId,
      reloaded: false,
      before: copy.content,
      after: typed.content
    }
    const drop = store.aside(note, {
      undone: () => put(nodeId, (held) => editNote(held, note.before), false),
      redone: () => put(nodeId, (held) => editNote(held, note.after), false)
    })
    session.current = { note, point: currentPoint(), drop }
  })

  const forget = useEventCallback((): void => {
    known.current = {}
    session.current = null
  })

  // Text that arrives from the file, by a reload or by reading a note again, is a step too.
  useEffect(() => {
    for (const [nodeId, now] of Object.entries(noteShadows)) {
      const was = known.current[nodeId]
      known.current[nodeId] = now
      // A save writes what was here; only text from the file is new to it.
      if (!was || now.dirty || now.baselineContent === was.baselineContent) continue
      if (now.baselineContent === was.content) continue
      // Going back to the older text leaves it unsaved, judged against the older file.
      const older = { ...was, dirty: true }
      const swap = (from: NoteShadow, to: NoteShadow) => (): void =>
        put(
          nodeId,
          // A save in between has settled what the file holds: only the text goes back.
          (copy) => (copy.baselineStamp === from.baselineStamp ? to : editNote(copy, to.content)),
          true
        )
      store.aside(
        { nodeId, reloaded: true, before: was.content, after: now.content },
        { undone: swap(now, older), redone: swap(older, now) }
      )
      changed(nodeId, true, false)
    }
  }, [noteShadows, store, put, changed])

  // The canvas does not take focus from the editor, so a press outside a note ends the session too.
  useEffect(() => {
    const onPress = (event: Event): void => {
      if (event.target instanceof Element && !event.target.closest('.notes-panel')) end()
    }
    document.addEventListener('pointerdown', onPress, true)
    return () => document.removeEventListener('pointerdown', onPress, true)
  }, [end])

  return { edit, end, forget }
}
