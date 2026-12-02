// Lays out the elements of one level, and, when asked, what is inside the containers among them, at any
// depth. Pure: elements and edges in, new places and sizes out; the callers (the assistants' `layout`
// operation and the app's tidy-up) turn the answer into edits. See layeredLayout for one level.
//
// A container's contents are laid out first, then the container grows (never shrinks) to hold them with a
// margin, and only then is the level the container sits on laid out, with the container as one block of
// its new size. An edge to something inside a container counts as an edge to the container. What is
// locked, and what is inside a locked container, never moves: it stays where it is and the rest is
// kept clear of it. A line is placed by its points and is left alone, and so is an element no edge joins
// to another of its level (a title, a note).
import { layerGapForEdges, type GapEdge } from './labelGap.ts'
import { layeredLayoutInPlace, type PlacedItem } from './layeredLayout.ts'

// A container keeps this much room to the right of and below what it holds.
export const CONTAINER_MARGIN = 30
// What a moved element keeps clear of one that stays.
const CLEARANCE = 20

export interface TreeNode {
  id: string
  parentId?: string
  // The top-left corner on the canvas, not relative to the parent.
  x: number
  y: number
  width: number
  height: number
  container?: boolean
  locked?: boolean
  line?: boolean
}

export interface TreeEdge extends GapEdge {
  source: string
  target: string
}

export interface NestedOptions {
  // `auto`: the way the edges of a level mostly run already.
  direction?: 'down' | 'right' | 'auto'
  gap?: number
  layerGap?: number
  // Also lay out what is inside the containers among the members, at any depth.
  nested?: boolean
  // With `nested`, only these elements inside a container are laid out (the others stay).
  include?: (id: string) => boolean
  // The container the members sit in, which grows to hold them once they are laid out.
  parent?: string
}

export interface NestedResult {
  // Where each element that was laid out now is, relative to its parent.
  local: Map<string, { x: number; y: number }>
  // Each container that grew.
  sizes: Map<string, { width: number; height: number }>
  // Members that are locked, or inside a locked container, and stayed.
  stayed: string[]
  // An element that was laid out still touches a locked one (there was no room clear of it).
  crowded: boolean
}

interface Box {
  x: number
  y: number
  width: number
  height: number
}

const clashes = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width + CLEARANCE &&
  b.x < a.x + a.width + CLEARANCE &&
  a.y < b.y + b.height + CLEARANCE &&
  b.y < a.y + a.height + CLEARANCE

// Moves the whole laid-out set, as one block, to the nearest place where none of it touches a box that stays.
function clearOfStaying(
  placed: readonly (Box & { id: string })[],
  staying: readonly Box[]
): { spots: Map<string, { x: number; y: number }>; clear: boolean } {
  const at = (dx: number, dy: number): Map<string, { x: number; y: number }> =>
    new Map(placed.map((p) => [p.id, { x: p.x + dx, y: p.y + dy }]))
  const touching = (dx: number, dy: number): number =>
    placed.filter((p) =>
      staying.some((l) =>
        clashes({ x: p.x + dx, y: p.y + dy, width: p.width, height: p.height }, l)
      )
    ).length
  if (staying.length === 0 || touching(0, 0) === 0) return { spots: at(0, 0), clear: true }
  const minX = Math.min(...placed.map((p) => p.x))
  const maxX = Math.max(...placed.map((p) => p.x + p.width))
  const minY = Math.min(...placed.map((p) => p.y))
  const maxY = Math.max(...placed.map((p) => p.y + p.height))
  const tries: [number, number][] = []
  for (const l of staying) {
    tries.push(
      [l.x + l.width + CLEARANCE - minX, 0],
      [l.x - CLEARANCE - maxX, 0],
      [0, l.y + l.height + CLEARANCE - minY],
      [0, l.y - CLEARANCE - maxY]
    )
  }
  const best = tries
    .filter(([dx, dy]) => touching(dx, dy) === 0)
    .sort((a, b) => Math.abs(a[0]) + Math.abs(a[1]) - (Math.abs(b[0]) + Math.abs(b[1])))[0]
  return best ? { spots: at(best[0], best[1]), clear: true } : { spots: at(0, 0), clear: false }
}

// Which way the edges between the elements mostly run now: to the right when their steps across
// outweigh their steps down, otherwise down.
function runOf(
  items: readonly PlacedItem[],
  joins: readonly { from: string; to: string }[]
): 'down' | 'right' {
  const centre = new Map(
    items.map((i) => [i.id, { x: i.x + i.width / 2, y: i.y + i.height / 2 }] as const)
  )
  let across = 0
  let down = 0
  for (const join of joins) {
    const a = centre.get(join.from)
    const b = centre.get(join.to)
    if (!a || !b) continue
    across += Math.abs(b.x - a.x)
    down += Math.abs(b.y - a.y)
  }
  return across > down ? 'right' : 'down'
}

export function layOutLevel(
  nodes: readonly TreeNode[],
  edges: readonly TreeEdge[],
  members: readonly string[],
  options: NestedOptions = {}
): NestedResult {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const children = new Map<string, string[]>()
  for (const n of nodes) {
    if (n.parentId === undefined || !byId.has(n.parentId)) continue
    children.set(n.parentId, [...(children.get(n.parentId) ?? []), n.id])
  }
  const pos = new Map(nodes.map((n) => [n.id, { x: n.x, y: n.y }]))
  const size = new Map(nodes.map((n) => [n.id, { width: n.width, height: n.height }]))
  const local = new Map<string, { x: number; y: number }>()
  const sizes = new Map<string, { width: number; height: number }>()
  const stayed: string[] = []
  let crowded = false

  const up = (id: string): TreeNode[] => {
    const chain: TreeNode[] = []
    for (let at = byId.get(id), hops = 0; at && hops < 200; hops += 1) {
      chain.push(at)
      at = at.parentId === undefined ? undefined : byId.get(at.parentId)
    }
    return chain
  }
  const isLocked = (id: string): boolean => up(id).some((n) => n.locked === true)
  const boxOf = (id: string): Box => ({
    ...(pos.get(id) as { x: number; y: number }),
    ...(size.get(id) as { width: number; height: number })
  })

  // The element and everything inside it move together.
  const shiftTree = (id: string, dx: number, dy: number): void => {
    const stack = [id]
    for (let at = stack.pop(); at !== undefined; at = stack.pop()) {
      const p = pos.get(at) as { x: number; y: number }
      pos.set(at, { x: p.x + dx, y: p.y + dy })
      stack.push(...(children.get(at) ?? []))
    }
  }

  // Stretches a container to keep CONTAINER_MARGIN to the right of and below what it holds.
  const grow = (id: string): boolean => {
    const at = boxOf(id)
    let right = 0
    let bottom = 0
    for (const kid of children.get(id) ?? []) {
      if (byId.get(kid)?.line) continue
      const box = boxOf(kid)
      right = Math.max(right, box.x + box.width - at.x)
      bottom = Math.max(bottom, box.y + box.height - at.y)
    }
    const width = Math.max(at.width, Math.round(right + CONTAINER_MARGIN))
    const height = Math.max(at.height, Math.round(bottom + CONTAINER_MARGIN))
    if (width === at.width && height === at.height) return false
    size.set(id, { width, height })
    sizes.set(id, { width, height })
    return true
  }

  // Lays out these siblings; true if anything at this level or inside it moved or grew.
  const layLevel = (ids: readonly string[]): boolean => {
    const level = ids.filter((id) => byId.has(id) && !byId.get(id)?.line)
    let changed = false
    if (options.nested) {
      for (const id of level) {
        if (!byId.get(id)?.container || isLocked(id)) continue
        const inside = (children.get(id) ?? []).filter((kid) => options.include?.(kid) ?? true)
        if (inside.length > 0 && layLevel(inside)) {
          grow(id)
          changed = true
        }
      }
    }
    const fixed = level.filter(isLocked)
    stayed.push(...fixed)
    const everyone: PlacedItem[] = level.map((id) => ({ id, ...boxOf(id) }))
    const items = everyone.filter((i) => !fixed.includes(i.id))
    const onLevel = new Set(level)
    const owner = (id: string): string | undefined => up(id).find((n) => onLevel.has(n.id))?.id
    const joins = edges.flatMap((edge) => {
      const from = owner(edge.source)
      const to = owner(edge.target)
      return from !== undefined && to !== undefined && from !== to ? [{ edge, from, to }] : []
    })
    const direction =
      options.direction && options.direction !== 'auto' ? options.direction : runOf(everyone, joins)
    const gapEdges = joins.map((j) => j.edge)
    const links = joins.map((j) => ({ from: j.from, to: j.to }))
    const layout = {
      direction,
      gap: options.gap,
      layerGap: options.layerGap ?? layerGapForEdges(gapEdges, direction),
      satelliteGap: layerGapForEdges(gapEdges, direction === 'right' ? 'down' : 'right')
    }
    // A locked element takes part as an anchor: the level is laid out with it, and what is not locked
    // is then carried so that the largest locked element the layout reached stands where it is. With
    // nothing locked, or no locked element joined to anything, only the rest is laid out.
    let spots = layeredLayoutInPlace(fixed.length > 0 ? everyone : items, links, layout)
    if (fixed.length > 0) {
      const area = (id: string): number => {
        const b = boxOf(id)
        return b.width * b.height
      }
      const anchor = fixed.filter((id) => spots.has(id)).sort((a, b) => area(b) - area(a))[0]
      if (anchor) {
        const laid = spots.get(anchor) as { x: number; y: number }
        const now = pos.get(anchor) as { x: number; y: number }
        spots = new Map(
          [...spots]
            .filter(([id]) => !fixed.includes(id))
            .map(([id, p]) => [id, { x: p.x + now.x - laid.x, y: p.y + now.y - laid.y }])
        )
      } else {
        spots = layeredLayoutInPlace(items, links, layout)
      }
    }
    // What stays (locked, or joined to nothing: a title, a note, a container no edge reaches) is left
    // alone, and what is laid out is kept clear of it.
    const cleared = clearOfStaying(
      items.filter((i) => spots.has(i.id)).map((i) => ({ ...i, ...spots.get(i.id) })),
      [...fixed.map(boxOf), ...items.filter((i) => !spots.has(i.id))]
    )
    if (!cleared.clear) crowded = true
    for (const [id, spot] of cleared.spots) {
      const now = pos.get(id) as { x: number; y: number }
      if (Math.abs(spot.x - now.x) < 0.01 && Math.abs(spot.y - now.y) < 0.01) continue
      const parent = byId.get(id)?.parentId
      const origin = (parent !== undefined && pos.get(parent)) || { x: 0, y: 0 }
      shiftTree(id, spot.x - now.x, spot.y - now.y)
      local.set(id, { x: spot.x - origin.x, y: spot.y - origin.y })
      changed = true
    }
    return changed
  }

  if (layLevel(members) && options.parent !== undefined && byId.has(options.parent)) {
    grow(options.parent)
  }
  return { local, sizes, stayed: [...new Set(stayed)], crowded }
}
