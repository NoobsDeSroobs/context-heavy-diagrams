import type { NodeChange } from '@xyflow/react'

export interface NodeChangeKind {
  // A continuous gesture (drag, resize) begins: one undo step for the whole of it.
  starting: boolean
  ending: boolean
}

// Where the gestures that React Flow reports begin and end. A `dimensions` change that carries no
// `resizing` flag is React Flow measuring a node by itself and is no gesture.
export function classifyNodeChanges(changes: readonly NodeChange[]): NodeChangeKind {
  const meaningful = changes.filter((change) => change.type !== 'select')
  return {
    starting: meaningful.some(
      (change) =>
        (change.type === 'position' && change.dragging === true) ||
        (change.type === 'dimensions' && change.resizing === true)
    ),
    ending: meaningful.some(
      (change) =>
        (change.type === 'position' && change.dragging === false) ||
        (change.type === 'dimensions' && change.resizing === false)
    )
  }
}
