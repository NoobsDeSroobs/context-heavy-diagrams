import type { Edge, Node } from '@xyflow/react'
import { edgeShift, nodeShifts, shiftPoints } from '@shared/edges/carryPoints'
import { layerGapForLabels } from '@shared/layout/labelGap'
import { layeredLayoutInPlace } from '@shared/layout/layeredLayout'
import type { LinePoint } from '@shared/diagram'
import { absolutePosition, subtractPosition } from '../nodes/nodePosition'

type Refusal = 'too-few' | 'different-levels' | 'no-edges'
export type TidyResult = { ok: true; nodes: Node[]; edges: Edge[] } | { ok: false; reason: Refusal }

export interface TidyOptions {
  // `auto`: the way the edges between the selected elements mostly run already.
  direction?: 'down' | 'right' | 'auto'
  gap?: number
}

export function tidyRefusal(reason: Refusal): string {
  switch (reason) {
    case 'too-few':
      return 'Select at least two elements to tidy up.'
    case 'different-levels':
      return 'The selected elements are not at one level. Select elements that share a container (or all sit at the top); a container goes with what is inside it.'
    case 'no-edges':
      return 'No edge joins the selected elements, so there is nothing to lay out by their connections.'
  }
}

// "Tidy up" the selected elements: they are laid out in layers that follow the edges between them
// (the same layout the assistants' `layout` operation uses). The set keeps its top-left corner, and
// the layers are as far apart as the labels of the edges need.
//
// What is laid out is the top of the selection: an element inside a selected container goes with the
// container, and an edge to it counts as an edge to the container. Those must share a parent, and only
// the ones an edge joins to another move (a title or a note stays). A line is placed by its points and
// is left out. An edge whose two ends did not move alike is attached by the app again (the side facing
// the other end), and its manual points go along where both ends moved alike and are dropped where they
// would be left behind. Pure: the canvas applies the answer as one undo step.
export function tidySelection(
  nodes: readonly Node[],
  edges: readonly Edge[],
  options: TidyOptions = {}
): TidyResult {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const selected = new Set(nodes.filter((n) => n.selected && n.type !== 'line').map((n) => n.id))
  const ancestors = (id: string): string[] => {
    const up: string[] = []
    for (let at = byId.get(id)?.parentId; at !== undefined && up.length < 200;) {
      up.push(at)
      at = byId.get(at)?.parentId
    }
    return up
  }
  const tops = nodes.filter(
    (n) => selected.has(n.id) && !ancestors(n.id).some((a) => selected.has(a))
  )
  if (tops.length < 2) return { ok: false, reason: 'too-few' }
  if (tops.some((n) => n.parentId !== tops[0].parentId)) {
    return { ok: false, reason: 'different-levels' }
  }
  const topIds = new Set(tops.map((n) => n.id))
  const topOf = (id: string): string | undefined =>
    topIds.has(id) ? id : ancestors(id).find((a) => topIds.has(a))
  const joins = edges
    .map((edge) => ({ edge, from: topOf(edge.source), to: topOf(edge.target) }))
    .filter(
      (j): j is { edge: Edge; from: string; to: string } =>
        j.from !== undefined && j.to !== undefined && j.from !== j.to
    )
  if (joins.length === 0) return { ok: false, reason: 'no-edges' }

  const items = tops.map((n) => ({
    id: n.id,
    ...absolutePosition(n, byId),
    width: n.width ?? 0,
    height: n.height ?? 0
  }))
  const direction =
    options.direction && options.direction !== 'auto' ? options.direction : runOf(items, joins)
  const labels = joins.map((j) => (typeof j.edge.data?.label === 'string' ? j.edge.data.label : ''))
  const spots = layeredLayoutInPlace(
    items,
    joins.map((j) => ({ from: j.from, to: j.to })),
    { direction, gap: options.gap, layerGap: layerGapForLabels(labels, direction) }
  )
  const parent = tops[0].parentId ? byId.get(tops[0].parentId) : undefined
  const parentOrigin = parent ? absolutePosition(parent, byId) : undefined
  const moved = nodes.map((n) => {
    const spot = spots.get(n.id)
    if (!spot) return n
    return { ...n, position: parentOrigin ? subtractPosition(spot, parentOrigin) : spot }
  })
  const shifts = nodeShifts(nodes, moved)
  const next = edges.map((edge) => {
    if (!shifts.has(edge.source) && !shifts.has(edge.target)) return edge
    const by = edgeShift(shifts, edge.source, edge.target)
    const points = (edge.data?.points as LinePoint[] | undefined) ?? []
    if (by) {
      return points.length === 0
        ? edge
        : { ...edge, data: { ...edge.data, points: shiftPoints(points, by) } }
    }
    return {
      ...edge,
      sourceHandle: null,
      targetHandle: null,
      ...(points.length > 0 ? { data: { ...edge.data, points: [] } } : {})
    }
  })
  return { ok: true, nodes: moved, edges: next }
}

// Which way the edges between the elements mostly run now: to the right when their steps across
// outweigh their steps down, otherwise down.
function runOf(
  items: readonly { id: string; x: number; y: number; width: number; height: number }[],
  joins: readonly { from: string; to: string }[]
): 'down' | 'right' {
  const at = new Map(
    items.map((i) => [i.id, { x: i.x + i.width / 2, y: i.y + i.height / 2 }] as const)
  )
  let across = 0
  let down = 0
  for (const join of joins) {
    const a = at.get(join.from)
    const b = at.get(join.to)
    if (!a || !b) continue
    across += Math.abs(b.x - a.x)
    down += Math.abs(b.y - a.y)
  }
  return across > down ? 'right' : 'down'
}
