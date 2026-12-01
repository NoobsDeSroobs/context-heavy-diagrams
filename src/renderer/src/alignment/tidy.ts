import type { Edge, Node } from '@xyflow/react'
import { edgeShift, nodeShifts, shiftPoints } from '@shared/edges/carryPoints'
import { layeredLayoutInPlace, type LayoutOptions } from '@shared/layout/layeredLayout'
import type { LinePoint } from '@shared/diagram'
import { absolutePosition, subtractPosition } from '../nodes/nodePosition'

export type TidyResult =
  { ok: true; nodes: Node[]; edges: Edge[] } | { ok: false; reason: 'too-few' | 'different-levels' }

// "Tidy up" the selected elements: they are laid out in layers that follow the edges between them
// (the same layout the assistants' `layout` operation uses), and the set keeps its top-left corner.
// Only the selected elements move, and only when they share a parent; a line is placed by its points
// and is left out. Manual edge points go along where both ends moved alike and are dropped where they
// would be left behind. Pure: the canvas applies the answer as one undo step.
export function tidySelection(
  nodes: readonly Node[],
  edges: readonly Edge[],
  options: LayoutOptions
): TidyResult {
  const selected = nodes.filter((n) => n.selected && n.type !== 'line')
  if (selected.length < 2) return { ok: false, reason: 'too-few' }
  if (selected.some((n) => n.parentId !== selected[0].parentId)) {
    return { ok: false, reason: 'different-levels' }
  }
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const ids = new Set(selected.map((n) => n.id))
  const spots = layeredLayoutInPlace(
    selected.map((n) => ({
      id: n.id,
      ...absolutePosition(n, byId),
      width: n.width ?? 0,
      height: n.height ?? 0
    })),
    edges
      .filter((e) => ids.has(e.source) && ids.has(e.target))
      .map((e) => ({ from: e.source, to: e.target })),
    options
  )
  const parent = selected[0].parentId ? byId.get(selected[0].parentId) : undefined
  const parentOrigin = parent ? absolutePosition(parent, byId) : undefined
  const moved = nodes.map((n) => {
    const spot = spots.get(n.id)
    if (!spot) return n
    return { ...n, position: parentOrigin ? subtractPosition(spot, parentOrigin) : spot }
  })
  const shifts = nodeShifts(nodes, moved)
  const next = edges.map((edge) => {
    const points = (edge.data?.points as LinePoint[] | undefined) ?? []
    if (points.length === 0) return edge
    if (!shifts.has(edge.source) && !shifts.has(edge.target)) return edge
    const by = edgeShift(shifts, edge.source, edge.target)
    return { ...edge, data: { ...edge.data, points: by ? shiftPoints(points, by) : [] } }
  })
  return { ok: true, nodes: moved, edges: next }
}
