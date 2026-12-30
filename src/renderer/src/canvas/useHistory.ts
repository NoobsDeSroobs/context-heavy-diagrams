import { useSyncExternalStore } from 'react'
import type { DiagramStore, HistoryState } from './diagramStore'

export interface History extends HistoryState {
  undo: () => void
  redo: () => void
  // A gesture that writes over time (a drag, a field being edited) is one step between these two.
  beginContinuousEdit: () => void
  endContinuousEdit: () => void
}

// The canvas's view of the history the diagram store keeps.
export function useHistory(store: DiagramStore): History {
  const { canUndo, canRedo } = useSyncExternalStore(store.subscribe, store.history)
  return {
    canUndo,
    canRedo,
    undo: store.undo,
    redo: store.redo,
    beginContinuousEdit: store.begin,
    endContinuousEdit: store.end
  }
}
