import type { Edge, Node } from '@xyflow/react'
import { edgeShift, nodeShifts, shiftPoints } from '@shared/edges/carryPoints'
import { choosePoints } from '@shared/edit/choosePoints'
import { MAX_POINTS_PER_SIDE } from '@shared/edit/model'
import { layerGapForEdges } from '@shared/layout/labelGap'
import { layeredLayoutInPlace } from '@shared/layout/layeredLayout'
import {
  createEmptyDiagram,
  type ConnectionPoint,
  type DiagramFile,
  type LinePoint
} from '@shared/diagram'
import { absolutePosition, subtractPosition } from '../nodes/nodePosition'

type Refusal = 'too-few' | 'different-levels' | 'no-edges'
export type TidyResult = { ok: true; nodes: Node[]; edges: Edge[] } | { ok: false; reason: Refusal }

export interface TidyOptions {
  // `auto`: the way the edges between the selected elements mostly run already.
  direction?: 'down' | 'right' | 'auto'
  gap?: number
  // How many connection points a side may hold (the diagram's own setting, else the app's).
  maxPointsPerSide?: number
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
// the other end, each on a connection point of its own, as `route_edges` chooses them), and its manual
// points go along where both ends moved alike and are dropped where they would be left behind. Pure:
// the canvas applies the answer as one undo step.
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
  const gapEdges = joins.map((j) => ({
    label: typeof j.edge.data?.label === 'string' ? j.edge.data.label : '',
    style: (j.edge.data?.style as Record<string, never> | undefined) ?? {}
  }))
  const spots = layeredLayoutInPlace(
    items,
    joins.map((j) => ({ from: j.from, to: j.to })),
    {
      direction,
      gap: options.gap,
      layerGap: layerGapForEdges(gapEdges, direction),
      satelliteGap: layerGapForEdges(gapEdges, direction === 'right' ? 'down' : 'right')
    }
  )
  const parent = tops[0].parentId ? byId.get(tops[0].parentId) : undefined
  const parentOrigin = parent ? absolutePosition(parent, byId) : undefined
  const moved = nodes.map((n) => {
    const spot = spots.get(n.id)
    if (!spot) return n
    return { ...n, position: parentOrigin ? subtractPosition(spot, parentOrigin) : spot }
  })
  const shifts = nodeShifts(nodes, moved)
  // The edges whose two ends did not move alike have to meet their elements on other sides now.
  const reattach = new Set<string>()
  for (const edge of edges) {
    if (!shifts.has(edge.source) && !shifts.has(edge.target)) continue
    if (!edgeShift(shifts, edge.source, edge.target)) reattach.add(edge.id)
  }
  const plan = choosePoints(
    pointsFile(moved, edges, reattach, options.maxPointsPerSide),
    reattach,
    options.maxPointsPerSide ?? MAX_POINTS_PER_SIDE
  )
  const planned = new Map(plan.diagram.nodes.map((n) => [n.id, n.connectionPoints]))
  const plannedEdges = new Map(plan.diagram.edges.map((e) => [e.id, e]))
  const withPoints = moved.map((n) => {
    if (!planned.has(n.id)) return n
    const was = n.data.connectionPoints as ConnectionPoint[] | undefined
    const now = planned.get(n.id)
    if (JSON.stringify(was ?? null) === JSON.stringify(now ?? null)) return n
    const data = { ...n.data }
    if (now) data.connectionPoints = now
    else delete data.connectionPoints
    return { ...n, data }
  })
  const next = edges.map((edge) => {
    if (!shifts.has(edge.source) && !shifts.has(edge.target)) return edge
    const points = (edge.data?.points as LinePoint[] | undefined) ?? []
    if (!reattach.has(edge.id)) {
      const by = edgeShift(shifts, edge.source, edge.target)
      return by && points.length > 0
        ? { ...edge, data: { ...edge.data, points: shiftPoints(points, by) } }
        : edge
    }
    // The ends the chooser could not place (a container, or boxes that overlap) are left to the app.
    const chosen = plannedEdges.get(edge.id)
    return {
      ...edge,
      sourceHandle: chosen?.sourceHandle ?? null,
      targetHandle: chosen?.targetHandle ?? null,
      ...(points.length > 0 ? { data: { ...edge.data, points: [] } } : {})
    }
  })
  return { ok: true, nodes: withPoints, edges: next }
}

// The diagram as the connection point chooser reads it: the elements where they now stand, and the
// edges that are to be put on new points without a handle at either end.
function pointsFile(
  nodes: readonly Node[],
  edges: readonly Edge[],
  reattach: ReadonlySet<string>,
  maxPointsPerSide: number | undefined
): DiagramFile {
  return {
    ...createEmptyDiagram(),
    maxConnectionPointsPerSide: maxPointsPerSide,
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type,
      position: n.position,
      size: { width: n.width ?? 0, height: n.height ?? 0 },
      ...(n.parentId ? { parentId: n.parentId } : {}),
      connectionPoints: n.data.connectionPoints as ConnectionPoint[] | undefined,
      data: { label: String(n.data.label ?? ''), kind: n.data.kind as string | undefined }
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      ...(reattach.has(e.id)
        ? {}
        : { sourceHandle: e.sourceHandle ?? undefined, targetHandle: e.targetHandle ?? undefined })
    }))
  }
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
