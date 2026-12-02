import type { Edge, Node } from '@xyflow/react'
import { edgeShift, nodeShifts, shiftPoints } from '@shared/edges/carryPoints'
import { choosePoints } from '@shared/edit/choosePoints'
import { MAX_POINTS_PER_SIDE } from '@shared/edit/model'
import { layOutLevel } from '@shared/layout/nestedLayout'
import {
  createEmptyDiagram,
  type ConnectionPoint,
  type DiagramFile,
  type LinePoint
} from '@shared/diagram'
import { absolutePosition } from '../nodes/nodePosition'

type Refusal = 'too-few' | 'different-levels' | 'no-edges' | 'locked'
export type TidyResult =
  { ok: true; nodes: Node[]; edges: Edge[]; notice?: string } | { ok: false; reason: Refusal }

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
    case 'locked':
      return 'Nothing could be moved: what the edges join is locked, or inside a locked container, and locked elements stay where they are. Unlock them to tidy those up.'
  }
}

// "Tidy up" the selected elements: they are laid out in layers that follow the edges between them
// (the same layout the assistants' `layout` operation uses). The set keeps its top-left corner, and
// the layers are as far apart as the labels of the edges need.
//
// What is laid out first is the inside of the selected containers, deepest first, among the selected
// elements in each (a container grows to hold what was laid out in it), and then the top of the
// selection, with a container as one block and an edge to something inside it counting as an edge to
// the container. Those must share a parent. An element no edge joins to another of its level stays
// (a title, a note), a line is placed by its points and is left out, and what is locked, or inside a
// locked container, never moves (the rest is kept clear of it). An edge whose two ends did not move alike
// is attached by the app again (the side facing the other end, each on a connection point of its own,
// as `route_edges` chooses them), and its manual points go along where both ends moved alike and are
// dropped where they would be left behind. Pure: the canvas applies the answer as one undo step.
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
  if (selected.size < 2) return { ok: false, reason: 'too-few' }
  if (tops.some((n) => n.parentId !== tops[0].parentId)) {
    return { ok: false, reason: 'different-levels' }
  }
  const result = layOutLevel(
    nodes.map((n) => ({
      id: n.id,
      ...(n.parentId ? { parentId: n.parentId } : {}),
      ...absolutePosition(n, byId),
      width: n.width ?? 0,
      height: n.height ?? 0,
      container: n.type === 'container',
      locked: n.data?.locked === true,
      line: n.type === 'line'
    })),
    edges.map((edge) => ({
      source: edge.source,
      target: edge.target,
      label: typeof edge.data?.label === 'string' ? edge.data.label : '',
      style: (edge.data?.style as Record<string, never> | undefined) ?? {}
    })),
    tops.map((n) => n.id),
    {
      direction: options.direction,
      gap: options.gap,
      nested: true,
      include: (id) => selected.has(id),
      ...(tops[0].parentId ? { parent: tops[0].parentId } : {})
    }
  )
  if (result.local.size === 0 && result.sizes.size === 0) {
    return { ok: false, reason: result.stayed.length > 0 ? 'locked' : 'no-edges' }
  }
  const moved = nodes.map((n) => {
    const at = result.local.get(n.id)
    const size = result.sizes.get(n.id)
    if (!at && !size) return n
    return {
      ...n,
      ...(at ? { position: at } : {}),
      ...(size ? { width: size.width, height: size.height } : {})
    }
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
  return {
    ok: true,
    nodes: withPoints,
    edges: next,
    ...(result.crowded
      ? { notice: 'Some elements could not be kept clear of the locked ones: check for overlaps.' }
      : {})
  }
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
