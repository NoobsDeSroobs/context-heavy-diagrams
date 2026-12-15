import type { Edge, EdgeChange } from '@xyflow/react'

// An edge end that names no connection point attaches by itself, and the canvas hands React Flow the
// edge with the handle it picked filled in. When an edge updates its own data through React Flow (a
// label slid along it, say), React Flow answers with a `replace` change that carries the edge as it
// was given, picked handle and all. Applied as it is, that stores the handle and the end stops
// following its element. A replaced edge keeps an end empty when the stored edge has it empty.
export function keepAutoEnds(
  changes: readonly EdgeChange[],
  stored: readonly Edge[]
): EdgeChange[] {
  const byId = new Map(stored.map((edge) => [edge.id, edge]))
  return changes.map((change) => {
    if (change.type !== 'replace') return change
    const was = byId.get(change.id)
    if (!was) return change
    return {
      ...change,
      item: {
        ...change.item,
        sourceHandle: was.sourceHandle ? change.item.sourceHandle : was.sourceHandle,
        targetHandle: was.targetHandle ? change.item.targetHandle : was.targetHandle
      }
    }
  })
}
