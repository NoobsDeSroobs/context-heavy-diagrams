// Places a set of boxes in layers that follow their links. Pure and stateless: sizes and links in,
// positions out, and the same input always gives the same output. It knows nothing of diagrams,
// containers or edges as the file stores them; the caller turns the answer into moves.
//
// Kept small on purpose: connected parts are laid out one by one and put side by side; a link that
// closes a cycle is read backwards; an element goes in the layer after the last one that leads to it;
// each layer is ordered by the average place of its neighbours; layers are centred on one another.
// A link that skips layers is not given stand-in points when ordering, so a long link can still cross
// an element: `route_edges` is what routes it round.

export interface LayoutItem {
  id: string
  width: number
  height: number
}

export interface LayoutLink {
  from: string
  to: string
}

export interface LayoutOptions {
  // `down`: links run from the top to the bottom (the default). `right`: from the left to the right.
  direction?: 'down' | 'right'
  // Between two elements of one layer.
  gap?: number
  // Between one layer and the next, where the labels of the links between them sit.
  layerGap?: number
  // A box with a fan of SATELLITE_FAN boxes or more that connect to nothing else keeps the first and the
  // last of them beside it, one before it and one after it in its own layer, so the fan is not one long
  // column: on by default, `false` keeps every one in the next layer.
  satellites?: boolean
  // Between such a box and its satellites, where the labels of the links between them sit; `gap` if absent.
  satelliteGap?: number
}

export const DEFAULT_GAP = 60
export const DEFAULT_LAYER_GAP = 100
const SWEEPS = 4
// How many boxes that connect to nothing else make a fan worth opening up.
export const SATELLITE_FAN = 5

export interface Placed {
  x: number
  y: number
}

// The top-left corner of every item, with the top-left of the whole drawing at (0, 0).
export function layeredLayout(
  items: readonly LayoutItem[],
  links: readonly LayoutLink[],
  options: LayoutOptions = {}
): Map<string, Placed> {
  const gap = options.gap ?? DEFAULT_GAP
  const layerGap = options.layerGap ?? DEFAULT_LAYER_GAP
  const right = options.direction === 'right'

  // The first item with an id counts; a link needs two known, different items and counts once.
  const order: LayoutItem[] = []
  const index = new Map<string, number>()
  for (const item of items) {
    if (index.has(item.id)) continue
    index.set(item.id, order.length)
    order.push(item)
  }
  const seen = new Set<string>()
  const out: number[][] = order.map(() => [])
  for (const link of links) {
    const a = index.get(link.from)
    const b = index.get(link.to)
    if (a === undefined || b === undefined || a === b) continue
    const key = `${a}>${b}`
    if (seen.has(key)) continue
    seen.add(key)
    out[a].push(b)
  }

  // Along the layers ("main") and across them ("cross"); `right` swaps what a box's size means.
  const mainSize = (i: number): number => (right ? order[i].width : order[i].height)
  const crossSize = (i: number): number => (right ? order[i].height : order[i].width)

  const placed = new Map<string, Placed>()
  let crossAt = 0
  for (const part of connectedParts(order.length, out)) {
    const laid = layOutPart(part, out, mainSize, crossSize, { gap, layerGap, options })
    for (const [i, spot] of laid.spots) {
      placed.set(
        order[i].id,
        right
          ? { x: spot.main, y: spot.cross + crossAt }
          : { x: spot.cross + crossAt, y: spot.main }
      )
    }
    crossAt += laid.cross + gap * 2
  }
  return placed
}

// The items that are joined, directly or not, in the order of their first member.
function connectedParts(count: number, out: readonly number[][]): number[][] {
  const near: number[][] = Array.from({ length: count }, () => [])
  out.forEach((targets, a) =>
    targets.forEach((b) => {
      near[a].push(b)
      near[b].push(a)
    })
  )
  const part = new Array<number>(count).fill(-1)
  const parts: number[][] = []
  for (let start = 0; start < count; start += 1) {
    if (part[start] !== -1) continue
    const members: number[] = []
    const stack = [start]
    part[start] = parts.length
    while (stack.length > 0) {
      const at = stack.pop() as number
      members.push(at)
      for (const next of near[at]) {
        if (part[next] === -1) {
          part[next] = parts.length
          stack.push(next)
        }
      }
    }
    parts.push(members.sort((a, b) => a - b))
  }
  return parts
}

interface LaidPart {
  spots: Map<number, { main: number; cross: number }>
  // How far the part reaches across the layers.
  cross: number
}

function layOutPart(
  members: readonly number[],
  out: readonly number[][],
  mainSize: (i: number) => number,
  crossSize: (i: number) => number,
  spacing: { gap: number; layerGap: number; options: LayoutOptions }
): LaidPart {
  const { gap, layerGap, options } = spacing
  const inPart = new Set(members)
  const forward = acyclic(members, out)
  const layerOf = layers(members, forward, inPart)
  const ordered = orderedRows(members, forward, layerOf)
  const satelliteOf = new Map<number, number>()
  const rows =
    options.satellites === false ? ordered : withSatellites(ordered, forward, satelliteOf)
  const between = (a: number, b: number): number =>
    satelliteOf.get(a) === b || satelliteOf.get(b) === a ? (options.satelliteGap ?? gap) : gap

  // Each layer is as thick as its thickest box and as wide as its boxes and gaps; the layers are centred.
  const widths = rows.map((row) =>
    row.reduce((sum, i, at) => sum + crossSize(i) + (at > 0 ? between(row[at - 1], i) : 0), 0)
  )
  const widest = Math.max(0, ...widths)
  const spots = new Map<number, { main: number; cross: number }>()
  let main = 0
  rows.forEach((row, r) => {
    let cross = (widest - widths[r]) / 2
    const thick = Math.max(...row.map(mainSize))
    row.forEach((i, at) => {
      if (at > 0) cross += between(row[at - 1], i)
      spots.set(i, {
        main: Math.round(main + (thick - mainSize(i)) / 2),
        cross: Math.round(cross)
      })
      cross += crossSize(i)
    })
    main += thick + layerGap
  })
  return { spots, cross: widest }
}

// A box with a fan of boxes that connect to nothing else (SATELLITE_FAN or more) keeps the first and the
// last of them next to it, in its own layer: the way a person draws a system with the people above and
// the databases below it, and the fan is shorter by two. `satelliteOf` is told which box each belongs to.
function withSatellites(
  rows: readonly (readonly number[])[],
  forward: ReadonlyMap<number, number[]>,
  satelliteOf: Map<number, number>
): number[][] {
  const degree = new Map<number, number>()
  for (const [a, targets] of forward) {
    for (const b of targets) {
      degree.set(a, (degree.get(a) ?? 0) + 1)
      degree.set(b, (degree.get(b) ?? 0) + 1)
    }
  }
  const next = rows.map((row) => [...row])
  for (let r = 0; r + 1 < rows.length; r += 1) {
    for (const hub of rows[r]) {
      const fan = (forward.get(hub) ?? []).filter(
        (i) => degree.get(i) === 1 && next[r + 1].includes(i)
      )
      if (fan.length < SATELLITE_FAN) continue
      const inRow = next[r + 1].filter((i) => fan.includes(i))
      const [before, after] = [inRow[0], inRow[inRow.length - 1]]
      next[r + 1] = next[r + 1].filter((i) => i !== before && i !== after)
      const at = next[r].indexOf(hub)
      next[r].splice(at + 1, 0, after)
      next[r].splice(at, 0, before)
      satelliteOf.set(before, hub)
      satelliteOf.set(after, hub)
    }
  }
  return next
}

// The links with every one that closes a cycle turned round. Starts from the items nothing leads to,
// in their order, so the first links read are the ones a person would call the start.
function acyclic(members: readonly number[], out: readonly number[][]): Map<number, number[]> {
  const hasIncoming = new Set<number>()
  for (const a of members) for (const b of out[a]) hasIncoming.add(b)
  const starts = [...members.filter((i) => !hasIncoming.has(i)), ...members]
  const state = new Map<number, 'open' | 'done'>()
  const forward = new Map<number, number[]>(members.map((i) => [i, []]))
  const visit = (a: number): void => {
    state.set(a, 'open')
    for (const b of out[a]) {
      if (state.get(b) === 'open') (forward.get(b) as number[]).push(a)
      else {
        ;(forward.get(a) as number[]).push(b)
        if (state.get(b) === undefined) visit(b)
      }
    }
    state.set(a, 'done')
  }
  for (const start of starts) if (state.get(start) === undefined) visit(start)
  return forward
}

// A layer for each item: one after the last of the items that lead to it, and an item nothing leads
// to sits just above the first one it leads to, so a start is not left far from what it starts.
function layers(
  members: readonly number[],
  forward: ReadonlyMap<number, number[]>,
  inPart: ReadonlySet<number>
): Map<number, number> {
  const incoming = new Map<number, number>(members.map((i) => [i, 0]))
  for (const a of members)
    for (const b of forward.get(a) as number[]) incoming.set(b, (incoming.get(b) as number) + 1)
  const layerOf = new Map<number, number>(members.map((i) => [i, 0]))
  const left = new Map(incoming)
  const queue = members.filter((i) => incoming.get(i) === 0)
  const topological: number[] = []
  for (let at = 0; at < queue.length; at += 1) {
    const a = queue[at]
    topological.push(a)
    for (const b of forward.get(a) as number[]) {
      layerOf.set(b, Math.max(layerOf.get(b) as number, (layerOf.get(a) as number) + 1))
      left.set(b, (left.get(b) as number) - 1)
      if (left.get(b) === 0) queue.push(b)
    }
  }
  for (const a of [...topological].reverse()) {
    const next = (forward.get(a) as number[]).filter((b) => inPart.has(b))
    if (incoming.get(a) === 0 && next.length > 0) {
      layerOf.set(a, Math.min(...next.map((b) => layerOf.get(b) as number)) - 1)
    }
  }
  const first = Math.min(...members.map((i) => layerOf.get(i) as number))
  for (const i of members) layerOf.set(i, (layerOf.get(i) as number) - first)
  return layerOf
}

// The items of each layer in the order that keeps their links short: a few sweeps down and up, each
// item moving to the average place of its neighbours in the layer before (or after) it.
function orderedRows(
  members: readonly number[],
  forward: ReadonlyMap<number, number[]>,
  layerOf: ReadonlyMap<number, number>
): number[][] {
  const count = Math.max(...members.map((i) => layerOf.get(i) as number)) + 1
  const rows: number[][] = Array.from({ length: count }, () => [])
  for (const i of members) rows[layerOf.get(i) as number].push(i)
  const before = new Map<number, number[]>(members.map((i) => [i, []]))
  for (const a of members)
    for (const b of forward.get(a) as number[]) (before.get(b) as number[]).push(a)

  // Where an item stands in its row, from the middle: rows of different lengths can be compared.
  const place = new Map<number, number>()
  const note = (row: readonly number[]): void =>
    row.forEach((i, at) => place.set(i, at - (row.length - 1) / 2))
  rows.forEach(note)

  const sweep = (row: number[], neighbours: ReadonlyMap<number, number[]>): void => {
    const key = (i: number): number => {
      const near = (neighbours.get(i) as number[]).map((n) => place.get(n) as number)
      return near.length === 0
        ? (place.get(i) as number)
        : near.reduce((a, b) => a + b, 0) / near.length
    }
    const keys = new Map(row.map((i) => [i, key(i)]))
    row.sort(
      (a, b) =>
        (keys.get(a) as number) - (keys.get(b) as number) ||
        (place.get(a) as number) - (place.get(b) as number) ||
        a - b
    )
    note(row)
  }
  for (let round = 0; round < SWEEPS; round += 1) {
    for (let r = 1; r < rows.length; r += 1) sweep(rows[r], before)
    for (let r = rows.length - 2; r >= 0; r -= 1) sweep(rows[r], forward)
  }
  return rows
}

export interface PlacedItem extends LayoutItem {
  x: number
  y: number
}

// The same layout with the set kept where it was: the top-left corner of the drawing is the top-left
// corner of the boxes as they stand, so a tidy-up does not send them across the canvas. Only what is
// joined to another box in the set is placed: a box with no link (a title, a note) stays where it is
// and is missing from the answer. The boxes start in the order they stand in across the layers, so
// the author's order is the tie-break and a layout done again changes little.
export function layeredLayoutInPlace(
  items: readonly PlacedItem[],
  links: readonly LayoutLink[],
  options: LayoutOptions = {}
): Map<string, Placed> {
  const known = new Set(items.map((i) => i.id))
  const joined = new Set<string>()
  for (const link of links) {
    if (link.from !== link.to && known.has(link.from) && known.has(link.to)) {
      joined.add(link.from)
      joined.add(link.to)
    }
  }
  const right = options.direction === 'right'
  const placed = items
    .filter((i) => joined.has(i.id))
    .sort((a, b) => (right ? a.y - b.y || a.x - b.x : a.x - b.x || a.y - b.y))
  if (placed.length === 0) return new Map()
  const spots = layeredLayout(placed, links, options)
  const corner = {
    x: Math.min(...placed.map((i) => i.x)),
    y: Math.min(...placed.map((i) => i.y))
  }
  return new Map([...spots].map(([id, p]) => [id, { x: corner.x + p.x, y: corner.y + p.y }]))
}
