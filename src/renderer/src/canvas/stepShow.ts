import type { Edge, Node } from '@xyflow/react'
import type { DiagramState } from './diagramStore'
import { changedElements, sameValue } from './savedState'

// What undo and redo have to show of the step they took, so that none goes by unseen.

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface StepShow {
  // The elements and connections that changed and are still drawn as they were.
  flash: string[]
  // Every place the step changed something, as it was and as it is.
  seen: Box[]
  // Where to go if none of those is on screen: the places as they are, or were for what is gone.
  now: Box[]
}

// The data of an element that is drawn on the canvas. A change to any other key (a note, a link,
// a tag) leaves it looking the same, and so does a key added later until it is listed here.
const DRAWN = new Set([
  'label',
  'style',
  'icons',
  'rotation',
  'points',
  'kind',
  'labelPosition',
  'labelOffset',
  'locked'
])

// The style keys of an element or connection that something else is painted over, given how many
// highlights match it.
export function paintedOver(item: Node | Edge, highlights: number): readonly string[] {
  const connection = 'source' in item
  // One highlight takes the border or line, and two or more are chips beside it (ADR 0025).
  if (highlights === 1 && (connection || item.type === 'entity' || item.type === 'container'))
    return ['stroke', 'strokeOpacity', 'strokeWidth']
  // A selected connection is drawn in the selection colour.
  return connection && item.selected ? ['stroke', 'strokeOpacity'] : []
}

const unseenChange = (was: Node | Edge, is: Node | Edge, painted: readonly string[]): boolean => {
  const a: Record<string, unknown> = was.data ?? {}
  const b: Record<string, unknown> = is.data ?? {}
  const old = (a.style ?? {}) as Record<string, unknown>
  const current = (b.style ?? {}) as Record<string, unknown>
  return (
    painted.some((key) => !sameValue(old[key], current[key])) ||
    [...new Set([...Object.keys(a), ...Object.keys(b)])].some(
      (key) => !DRAWN.has(key) && !sameValue(a[key], b[key])
    )
  )
}

// Read from the state and not from the canvas, which has not drawn the step yet.
export function boxOf(node: Node, nodes: Node[]): Box {
  let { x, y } = node.position
  for (let at = node.parentId; at !== undefined;) {
    const parent = nodes.find((n) => n.id === at)
    if (!parent) break
    x += parent.position.x
    y += parent.position.y
    at = parent.parentId
  }
  return {
    x,
    y,
    width: node.width ?? node.measured?.width ?? 0,
    height: node.height ?? node.measured?.height ?? 0
  }
}

// An element's place, or for a connection the two it joins.
function placesOf(item: Node | Edge, state: DiagramState): Box[] {
  const ids = 'source' in item ? [item.source, item.target] : [item.id]
  return ids.flatMap((id) => {
    const node = state.nodes.find((n) => n.id === id)
    return node ? [boxOf(node, state.nodes)] : []
  })
}

const byId = (state: DiagramState): Map<string, Node | Edge> =>
  new Map([...state.nodes, ...state.edges].map((item) => [item.id, item]))

export function stepShow(
  before: DiagramState,
  after: DiagramState,
  // The elements whose note text the step changed: nothing of that is in the state.
  noted: ReadonlySet<string>,
  // What a visibility set hides is told of, not gone to.
  hidden: (item: Node | Edge) => boolean,
  // The style keys painted over, whose change is not seen.
  painted: (item: Node | Edge) => readonly string[]
): StepShow {
  const was = byId(before)
  const is = byId(after)
  const ids = new Set([...changedElements(before, after).map((item) => item.id), ...noted])
  const shown: StepShow = { flash: [], seen: [], now: [] }
  for (const id of ids) {
    const old = was.get(id)
    const current = is.get(id)
    const item = current ?? old
    if (!item || hidden(item)) continue
    if (current && (noted.has(id) || (old && unseenChange(old, current, painted(current)))))
      shown.flash.push(id)
    const past = old ? placesOf(old, before) : []
    const present = current ? placesOf(current, after) : []
    shown.seen.push(...past, ...present)
    shown.now.push(...(current ? present : past))
  }
  return shown
}
