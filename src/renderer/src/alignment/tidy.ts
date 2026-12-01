import type { Edge, Node } from '@xyflow/react'
import { edgeShift, nodeShifts, shiftPoints } from '@shared/edges/carryPoints'
import { layerGapForLabels } from '@shared/layout/labelGap'
import { layeredLayoutInPlace } from '@shared/layout/layeredLayout'
import type { LinePoint } from '@shared/diagram'
import { absolutePosition, subtractPosition } from '../nodes/nodePosition'

export type TidyResult =
  | { ok: true; nodes: Node[]; edges: Edge[] }
  | { ok: false; reason: 'too-few' | 'different-levels' | 'no-edges' }

export interface TidyOptions {
  // `auto`: the way the edges between the selected elements mostly run already.
  direction?: 'down' | 'right' | 'auto'
  gap?: number
}

// "Tidy up" the selected elements: they are laid out in layers that follow the edges between them
// (the same layout the assistants' `layout` operation uses). The set keeps its top-left corner, and
// the layers are as far apart as the labels of the edges need. Only the selected elements that an edge
// joins to another selected element move, and only when the selected ones share a parent; a line is
// placed by its points and is left out. The edges between the elements that moved are attached by the
// app (the side facing the other end), and their manual points go along where both ends moved alike
// and are dropped where they would be left behind. Pure: the canvas applies the answer as one undo step.
export function tidySelection(
  nodes: readonly Node[],
  edges: readonly Edge[],
  options: TidyOptions = {}
): TidyResult {
  const selected = nodes.filter((n) => n.selected && n.type !== 'line')
  if (selected.length < 2) return { ok: false, reason: 'too-few' }
  if (selected.some((n) => n.parentId !== selected[0].parentId)) {
    return { ok: false, reason: 'different-levels' }
  }
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const ids = new Set(selected.map((n) => n.id))
  const among = edges.filter((e) => ids.has(e.source) && ids.has(e.target) && e.source !== e.target)
  if (among.length === 0) return { ok: false, reason: 'no-edges' }
  const items = selected.map((n) => ({
    id: n.id,
    ...absolutePosition(n, byId),
    width: n.width ?? 0,
    height: n.height ?? 0
  }))
  const direction =
    options.direction && options.direction !== 'auto' ? options.direction : runOf(items, among)
  const labels = among.map((e) => (typeof e.data?.label === 'string' ? e.data.label : ''))
  const spots = layeredLayoutInPlace(
    items,
    among.map((e) => ({ from: e.source, to: e.target })),
    { direction, gap: options.gap, layerGap: layerGapForLabels(labels, direction) }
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
    let out = edge
    if (spots.has(edge.source) && spots.has(edge.target)) {
      out = { ...out, sourceHandle: null, targetHandle: null }
    }
    const points = (edge.data?.points as LinePoint[] | undefined) ?? []
    if (points.length === 0) return out
    if (!shifts.has(edge.source) && !shifts.has(edge.target)) return out
    const by = edgeShift(shifts, edge.source, edge.target)
    return { ...out, data: { ...out.data, points: by ? shiftPoints(points, by) : [] } }
  })
  return { ok: true, nodes: moved, edges: next }
}

// Which way the edges between the elements mostly run now: to the right when their steps across
// outweigh their steps down, otherwise down.
function runOf(
  items: readonly { id: string; x: number; y: number; width: number; height: number }[],
  edges: readonly Edge[]
): 'down' | 'right' {
  const at = new Map(
    items.map((i) => [i.id, { x: i.x + i.width / 2, y: i.y + i.height / 2 }] as const)
  )
  let across = 0
  let down = 0
  for (const edge of edges) {
    const a = at.get(edge.source)
    const b = at.get(edge.target)
    if (!a || !b) continue
    across += Math.abs(b.x - a.x)
    down += Math.abs(b.y - a.y)
  }
  return across > down ? 'right' : 'down'
}
