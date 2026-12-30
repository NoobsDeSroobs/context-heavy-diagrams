import { useCallback, useRef, useState } from 'react'
import type { Edge, Node } from '@xyflow/react'
import type { CanvasApi } from './canvasApi'

// Undo/redo — see ADR 0018. Deliberately just {nodes, edges}, not
// viewport: panning/zooming isn't a content edit worth undoing.
interface HistorySnapshot {
  nodes: Node[]
  edges: Edge[]
}
const MAX_HISTORY = 50

// Undo/redo history (ADR 0018): explicit pushSnapshot calls at each mutation site, not an effect
// reacting to nodes/edges changes. The effect version broke under React StrictMode's dev
// double-invoke: its only output was a ref mutation (lastSettledRef), and an effect whose side
// effect isn't safe to run twice is what StrictMode catches. StrictMode doesn't double-invoke
// event-handler callbacks.
export function useHistory({
  graphRef,
  setNodes,
  setEdges,
  markDirty
}: Pick<CanvasApi, 'graphRef' | 'setNodes' | 'setEdges' | 'markDirty'>): {
  past: HistorySnapshot[]
  future: HistorySnapshot[]
  setPast: React.Dispatch<React.SetStateAction<HistorySnapshot[]>>
  setFuture: React.Dispatch<React.SetStateAction<HistorySnapshot[]>>
  pushSnapshot: () => void
  beginContinuousEdit: () => void
  endContinuousEdit: () => void
  isContinuousEdit: () => boolean
  undo: () => void
  redo: () => void
} {
  const [past, setPast] = useState<HistorySnapshot[]>([])
  const [future, setFuture] = useState<HistorySnapshot[]>([])
  // Mid-drag/resize/rotate: don't split one continuous gesture into many
  // undo steps. Only beginContinuousEdit/endContinuousEdit touch this —
  // once from the onNodesChange wrapper in Canvas (position/dimension changes
  // carry their own dragging/resizing flag), once from TextNode's rotation
  // handler (no such flag there — it's just repeated updateNodeData calls).
  const interactionInProgressRef = useRef(false)

  const pushSnapshot = useCallback(() => {
    const snapshot = { ...graphRef.current }
    setPast((prev) => {
      // An edit made through updateNodeData is snapshotted by its caller and again when React Flow
      // reports the change as a `replace` (onNodesChange). The second one holds the very same
      // graph, so Undo would seem to do nothing once. A graph already on top is not pushed again.
      const top = prev[prev.length - 1]
      if (top && top.nodes === snapshot.nodes && top.edges === snapshot.edges) return prev
      const next = [...prev, snapshot]
      return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next
    })
    setFuture([])
    markDirty()
  }, [graphRef, markDirty])

  // Push once at the start of a continuous gesture (guarded so a mid-drag
  // call is a no-op, not a fresh snapshot), never at the end.
  const beginContinuousEdit = useCallback(() => {
    if (!interactionInProgressRef.current) {
      pushSnapshot()
      interactionInProgressRef.current = true
    }
  }, [pushSnapshot])

  const endContinuousEdit = useCallback(() => {
    interactionInProgressRef.current = false
  }, [])

  // True between begin and end: the gesture already holds its one snapshot, so a change made
  // through a path that snapshots on its own (an edge's data, see onEdgesChange) must not add more.
  const isContinuousEdit = useCallback(() => interactionInProgressRef.current, [])

  const undo = useCallback(() => {
    if (past.length === 0) return
    const previous = past[past.length - 1]
    setFuture((prev) => [...prev, { ...graphRef.current }])
    setPast((prev) => prev.slice(0, -1))
    setNodes(previous.nodes)
    setEdges(previous.edges)
    // Going back is a change too: the file on disk may hold what was just undone (ADR 0040).
    markDirty()
  }, [past, graphRef, setNodes, setEdges, markDirty])

  const redo = useCallback(() => {
    if (future.length === 0) return
    const next = future[future.length - 1]
    setPast((prev) => [...prev, { ...graphRef.current }])
    setFuture((prev) => prev.slice(0, -1))
    setNodes(next.nodes)
    setEdges(next.edges)
    markDirty()
  }, [future, graphRef, setNodes, setEdges, markDirty])

  return {
    past,
    future,
    setPast,
    setFuture,
    pushSnapshot,
    beginContinuousEdit,
    endContinuousEdit,
    isContinuousEdit,
    undo,
    redo
  }
}
