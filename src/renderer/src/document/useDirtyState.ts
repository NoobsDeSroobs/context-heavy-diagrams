import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { anyNoteDirty, type NoteShadow } from '@shared/document/documentSave'
import type { DiagramStore } from '../canvas/diagramStore'

// Dirty state is per file (ADR 0040): the diagram, the "hub", has its own mark, which its store
// keeps, and each note has one inside its shadow. `isDirty` (close prompt, autosave, reload
// confirms) is "any of them".
export function useDirtyState(store: DiagramStore): {
  hubDirty: boolean
  noteShadows: Record<string, NoteShadow>
  setNoteShadows: React.Dispatch<React.SetStateAction<Record<string, NoteShadow>>>
  noteShadowsRef: React.MutableRefObject<Record<string, NoteShadow>>
  isDirty: boolean
} {
  const hubDirty = useSyncExternalStore(store.subscribe, store.unsaved)
  // In-memory copies ("shadows") of the notes that are open or have
  // unsaved edits — content, baseline and dirty flag per note (documentSave.ts).
  // A note nobody has touched has no entry: it is just a file on disk.
  const [noteShadows, setNoteShadows] = useState<Record<string, NoteShadow>>({})
  const isDirty = hubDirty || anyNoteDirty(noteShadows)
  // The latest shadows, readable from callbacks that must not depend on them
  // (a diagram reload needs to know which notes have unsaved edits).
  const noteShadowsRef = useRef(noteShadows)
  useEffect(() => {
    noteShadowsRef.current = noteShadows
  })
  return { hubDirty, noteShadows, setNoteShadows, noteShadowsRef, isDirty }
}
