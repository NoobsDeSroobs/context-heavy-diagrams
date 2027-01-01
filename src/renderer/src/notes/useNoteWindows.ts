import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Node } from '@xyflow/react'
import type { NoteShadow } from '@shared/document/documentSave'
import { pruneCleanShadows } from '../document/noteShadows'
import type { FrameRect } from '../ui/useFloatingFrame'
import type { NoteMode } from './NotesPanel'

export interface NoteWindowEntry {
  nodeId: string
  rect: FrameRect
  mode: NoteMode
}

export interface NoteWindowsState {
  windows: NoteWindowEntry[]
  // The mode of the note in the dock, and the times it was asked for while already there.
  dockMode: NoteMode
  setDockMode: (mode: NoteMode) => void
  dockFlash: number
  flashOf: (nodeId: string) => number
  // Every note on screen, docked or floating.
  openIds: ReadonlySet<string>
  // "Open note" on the canvas: the window that has it comes to the front, else it opens docked.
  showNote: (nodeId: string) => void
  // A link to a note: as above, in preview so its own links work, and the dock flashes if the note
  // is already there.
  openLinked: (nodeId: string) => void
  undock: () => void
  dock: (nodeId: string) => void
  close: (nodeId: string) => void
  closeAll: () => void
  setRect: (nodeId: string, rect: FrameRect) => void
  setMode: (nodeId: string, mode: NoteMode) => void
}

export const noteWindowKey = (nodeId: string): string => `note:${nodeId}`

const SIZE = { width: 380, height: 320 }
const newRect = (index: number): FrameRect => ({ x: 96 + index * 28, y: 96 + index * 28, ...SIZE })

// Which notes are open and where. A note is in one place only: the dock or one window.
export function useNoteWindows({
  notesPanelNodeId,
  setNotesPanelNodeId,
  openNotesPanel,
  nodes,
  setNoteShadows,
  raise
}: {
  notesPanelNodeId: string | null
  setNotesPanelNodeId: (nodeId: string | null) => void
  openNotesPanel: (nodeId: string) => void
  nodes: Node[]
  setNoteShadows: React.Dispatch<React.SetStateAction<Record<string, NoteShadow>>>
  raise: (key: string) => void
}): NoteWindowsState {
  const [windows, setWindows] = useState<NoteWindowEntry[]>([])
  const [dockMode, setDockMode] = useState<NoteMode>('preview')
  const [flashes, setFlashes] = useState<Record<string, number>>({})
  const [dockFlash, setDockFlash] = useState(0)

  // A window goes with its element. Dropped during the render, so undoing a deletion does not bring
  // the window back.
  if (windows.length > 0) {
    const ids = new Set(nodes.map((n) => n.id))
    if (windows.some((w) => !ids.has(w.nodeId))) {
      setWindows(windows.filter((w) => ids.has(w.nodeId)))
    }
  }

  const openIds = useMemo(() => {
    const ids = new Set(windows.map((w) => w.nodeId))
    if (notesPanelNodeId) ids.add(notesPanelNodeId)
    return ids
  }, [windows, notesPanelNodeId])

  // However a note closes, clean copies of the notes not open are dropped (ADR 0040).
  useEffect(() => {
    setNoteShadows((prev) => pruneCleanShadows(prev, openIds))
  }, [openIds, setNoteShadows])

  const bringForward = useCallback(
    (nodeId: string) => {
      raise(noteWindowKey(nodeId))
      setFlashes((prev) => ({ ...prev, [nodeId]: (prev[nodeId] ?? 0) + 1 }))
    },
    [raise]
  )

  const showNote = useCallback(
    (nodeId: string) => {
      if (windows.some((w) => w.nodeId === nodeId)) bringForward(nodeId)
      else openNotesPanel(nodeId)
    },
    [windows, bringForward, openNotesPanel]
  )

  const openLinked = useCallback(
    (nodeId: string) => {
      if (windows.some((w) => w.nodeId === nodeId)) bringForward(nodeId)
      else if (nodeId === notesPanelNodeId) setDockFlash((n) => n + 1)
      else {
        setDockMode('preview')
        openNotesPanel(nodeId)
      }
    },
    [windows, notesPanelNodeId, bringForward, openNotesPanel]
  )

  const undock = useCallback(() => {
    if (!notesPanelNodeId) return
    const nodeId = notesPanelNodeId
    setWindows((prev) => [...prev, { nodeId, rect: newRect(prev.length), mode: dockMode }])
    setFlashes((prev) => ({ ...prev, [nodeId]: 0 }))
    setNotesPanelNodeId(null)
  }, [notesPanelNodeId, dockMode, setNotesPanelNodeId])

  // The dock holds one note: a note already there takes the place of the window that docks.
  const dock = useCallback(
    (nodeId: string) => {
      const entry = windows.find((w) => w.nodeId === nodeId)
      if (!entry) return
      const docked = notesPanelNodeId
      setWindows((prev) =>
        prev.flatMap((w) => {
          if (w.nodeId !== nodeId) return [w]
          return docked && docked !== nodeId
            ? [{ nodeId: docked, rect: entry.rect, mode: dockMode }]
            : []
        })
      )
      setDockMode(entry.mode)
      openNotesPanel(nodeId)
    },
    [windows, notesPanelNodeId, dockMode, openNotesPanel]
  )

  const close = useCallback((nodeId: string) => {
    setWindows((prev) => prev.filter((w) => w.nodeId !== nodeId))
    setFlashes((prev) => ({ ...prev, [nodeId]: 0 }))
  }, [])

  const closeAll = useCallback(() => setWindows([]), [])

  const setRect = useCallback((nodeId: string, rect: FrameRect) => {
    setWindows((prev) => prev.map((w) => (w.nodeId === nodeId ? { ...w, rect } : w)))
  }, [])

  const setMode = useCallback((nodeId: string, mode: NoteMode) => {
    setWindows((prev) => prev.map((w) => (w.nodeId === nodeId ? { ...w, mode } : w)))
  }, [])

  const flashOf = useCallback((nodeId: string) => flashes[nodeId] ?? 0, [flashes])

  return {
    windows,
    dockMode,
    setDockMode,
    dockFlash,
    flashOf,
    openIds,
    showNote,
    openLinked,
    undock,
    dock,
    close,
    closeAll,
    setRect,
    setMode
  }
}
