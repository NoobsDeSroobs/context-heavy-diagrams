import type { Edge, Node } from '@xyflow/react'
import type { DiagramState } from './diagramStore'
import { changedElements } from './savedState'

// What undo and redo have to show of the step they took, so that none goes by unseen.

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface StepShow {
  // The elements and connections the step changed or brought back.
  flash: string[]
  // Every place the step changed something, as it was and as it is.
  seen: Box[]
  // Where to go if none of those is on screen: the places as they are, or were for what is gone.
  now: Box[]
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
  hidden: (item: Node | Edge) => boolean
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
    if (current) shown.flash.push(id)
    const past = old ? placesOf(old, before) : []
    const present = current ? placesOf(current, after) : []
    shown.seen.push(...past, ...present)
    shown.now.push(...(current ? present : past))
  }
  return shown
}
