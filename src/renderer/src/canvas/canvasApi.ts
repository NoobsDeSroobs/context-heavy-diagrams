import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import type { Edge, Node, ReactFlowInstance } from '@xyflow/react'
import type { DiagramStore } from './diagramStore'

// What a canvas feature hook needs from the rest of the canvas. What it writes is an undo step by
// itself (diagramStore.ts). Hooks destructure what they use, so their callback dependencies stay
// the individual members and the object's own identity is irrelevant.
export interface CanvasApi {
  rfInstance: ReactFlowInstance
  // Everything saved in the file, for a hook that holds a part of it.
  store: DiagramStore
  graphRef: MutableRefObject<{ nodes: Node[]; edges: Edge[] }>
  setNodes: Dispatch<SetStateAction<Node[]>>
  setEdges: Dispatch<SetStateAction<Edge[]>>
  markDirty: () => void
  currentPath: string | null
}
