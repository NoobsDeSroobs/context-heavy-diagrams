import type { Edge, Node } from '@xyflow/react'
import { switchActiveDirectionSet } from '../edges/edgeDirectionSets'
import type { DiagramState } from './diagramStore'

// Equal as the file would hold it: a key holding undefined is the same as no key.
export function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, i) => sameValue(item, b[i]))
    )
  }
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  for (const key in left) if (!sameValue(left[key], right[key])) return false
  for (const key in right) if (!(key in left) && right[key] !== undefined) return false
  return true
}

const sameList = <T>(a: T[], b: T[], same: (x: T, y: T) => boolean): boolean =>
  a === b || (a.length === b.length && a.every((item, i) => item === b[i] || same(item, b[i])))

// What the file keeps of a node. Selection, measurements and the fields derived from `data` are not
// part of the diagram.
const sameNode = (a: Node, b: Node): boolean =>
  a.id === b.id &&
  a.type === b.type &&
  a.parentId === b.parentId &&
  a.position.x === b.position.x &&
  a.position.y === b.position.y &&
  a.width === b.width &&
  a.height === b.height &&
  sameValue(a.data, b.data)

const sameEdge = (a: Edge, b: Edge): boolean =>
  a.id === b.id &&
  a.type === b.type &&
  a.source === b.source &&
  a.target === b.target &&
  (a.sourceHandle ?? null) === (b.sourceHandle ?? null) &&
  (a.targetHandle ?? null) === (b.targetHandle ?? null) &&
  sameValue(a.data, b.data)

// Which threats and elements the security matrix shows is a way of looking at it.
const withoutHidden = (security: DiagramState['security']): DiagramState['security'] => ({
  ...security,
  hiddenThreatIds: undefined,
  hiddenEntityIds: undefined
})

// Whether one field holds the same diagram in both. How the diagram is looked at (which direction
// set is shown, what the matrix hides) is not part of it, even where the file remembers it. The set
// the diagram opens with is.
export function sameField(key: keyof DiagramState, a: DiagramState, b: DiagramState): boolean {
  if (a[key] === b[key]) return true
  switch (key) {
    case 'nodes':
      return sameList(a.nodes, b.nodes, sameNode)
    case 'edges':
      return sameList(a.edges, b.edges, sameEdge)
    case 'activeEdgeDirectionSetId':
      return true
    case 'security':
      return sameValue(withoutHidden(a.security), withoutHidden(b.security))
    default:
      return sameValue(a[key], b[key])
  }
}

// Whether the file would differ. Stricter than `sameField`: what the matrix hides is saved, though
// changing it is no edit.
export const sameInFile = (key: keyof DiagramState, a: DiagramState, b: DiagramState): boolean =>
  key === 'security' ? sameValue(a.security, b.security) : sameField(key, a, b)

export type DiagramField = keyof DiagramState

export function changedFields(a: DiagramState, b: DiagramState): DiagramField[] {
  return (Object.keys(a) as DiagramField[]).filter((key) => !sameField(key, a, b))
}

// The state after going to `target` from `current` for a step that changed `fields`. Only those are
// taken back, so that what was written beside the history since (a note's path at a save, say) is
// kept, and the diagram is still looked at the way `current` looks at it. Elements and connections
// go together: with them comes the selection the step was made with.
export function restoreState(
  target: DiagramState,
  current: DiagramState,
  fields: readonly DiagramField[]
): DiagramState {
  const next: DiagramState = { ...current }
  const take = <K extends DiagramField>(key: K): void => {
    next[key] = target[key]
  }
  for (const key of fields) take(key)

  const setIds = next.edgeDirectionSets.map((s) => s.id)
  const shown = current.activeEdgeDirectionSetId
  if (shown === undefined || !setIds.includes(shown)) {
    next.activeEdgeDirectionSetId = target.activeEdgeDirectionSetId
  }

  if (fields.includes('nodes') || fields.includes('edges')) {
    // A snapshot is taken as a gesture begins, so it must not come back in the middle of one.
    next.nodes = target.nodes.map((n) =>
      n.dragging || n.resizing ? { ...n, dragging: false, resizing: false } : n
    )
    const held = target.activeEdgeDirectionSetId ?? setIds[0]
    const wanted = next.activeEdgeDirectionSetId
    // Always a new list: the edges changing with the elements is what says this is not a move
    // (useCarryEdgePoints).
    next.edges =
      setIds.length >= 2 && wanted && held && wanted !== held && setIds.includes(held)
        ? switchActiveDirectionSet(
            target.edges,
            setIds,
            held,
            wanted,
            new Map(next.nodes.map((n) => [n.id, n]))
          )
        : [...target.edges]
  }

  if (fields.includes('security')) {
    const threats = new Set(next.security.threats.map((t) => t.id))
    const entities = new Set(next.security.matrixEntityIds)
    next.security = {
      ...next.security,
      hiddenThreatIds: current.security.hiddenThreatIds?.filter((id) => threats.has(id)),
      hiddenEntityIds: current.security.hiddenEntityIds?.filter((id) => entities.has(id))
    }
  }
  return next
}

// Which elements and connections are selected, as one string.
export const selectionKey = (state: DiagramState): string =>
  [...state.nodes, ...state.edges]
    .filter((item) => item.selected)
    .map((item) => item.id)
    .join('\n')

// What was adjusted, if the change is only an adjustment of elements that are still the same ones:
// moved, resized, turned, restyled, a point dragged. Null for anything else (made, removed, renamed,
// tagged, a setting), which is always a step of its own.
export function adjustment(before: DiagramState, after: DiagramState): string | null {
  const touched: string[] = []
  const fields = changedFields(before, after)
  if (fields.some((key) => key !== 'nodes' && key !== 'edges')) return null
  if (before.nodes.length !== after.nodes.length || before.edges.length !== after.edges.length) {
    return null
  }
  for (const [i, a] of before.nodes.entries()) {
    const b = after.nodes[i]
    if (a === b) continue
    if (a.id !== b.id || a.type !== b.type || a.parentId !== b.parentId) return null
    if (a.position.x !== b.position.x || a.position.y !== b.position.y) touched.push(`${a.id} at`)
    if (a.width !== b.width || a.height !== b.height) touched.push(`${a.id} size`)
    if (!adjustedData(a.id, a.data, b.data, touched)) return null
  }
  for (const [i, a] of before.edges.entries()) {
    const b = after.edges[i]
    if (a === b) continue
    if (
      a.id !== b.id ||
      a.type !== b.type ||
      a.source !== b.source ||
      a.target !== b.target ||
      (a.sourceHandle ?? null) !== (b.sourceHandle ?? null) ||
      (a.targetHandle ?? null) !== (b.targetHandle ?? null) ||
      !adjustedData(a.id, a.data ?? {}, b.data ?? {}, touched)
    ) {
      return null
    }
  }
  return touched.length > 0 ? touched.sort().join(', ') : null
}

function adjustedData(
  id: string,
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  touched: string[]
): boolean {
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const a = before[key]
    const b = after[key]
    if (sameValue(a, b)) continue
    if (key === 'rotation') touched.push(`${id} rotation`)
    else if (key === 'style') {
      const from = (a ?? {}) as Record<string, unknown>
      const to = (b ?? {}) as Record<string, unknown>
      for (const part of new Set([...Object.keys(from), ...Object.keys(to)])) {
        if (!sameValue(from[part], to[part])) touched.push(`${id} style.${part}`)
      }
    } else if (key === 'points' && Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
      touched.push(`${id} points`)
    } else return false
  }
  return true
}

// The elements a step brought, took or altered: as they are after it, or were, for the ones gone.
export function changedElements(before: DiagramState, after: DiagramState): (Node | Edge)[] {
  const differing = <T extends Node | Edge>(
    was: T[],
    now: T[],
    same: (a: T, b: T) => boolean
  ): T[] => {
    if (was === now) return []
    const gone = new Map(was.map((el) => [el.id, el]))
    const changed = now.filter((el) => {
      const prior = gone.get(el.id)
      gone.delete(el.id)
      return !prior || (prior !== el && !same(prior, el))
    })
    return [...changed, ...gone.values()]
  }
  return [
    ...differing(before.nodes, after.nodes, sameNode),
    ...differing(before.edges, after.edges, sameEdge)
  ]
}

// What a save rewrote in the elements (a note renamed with its element, references moved by Save
// As), as a change that can be made to an older state too: whatever still holds the old value gets
// the new one. The files have moved, whatever is undone afterwards.
export function rewrites(before: Node[], after: Node[]): (nodes: Node[]) => Node[] {
  const old = new Map(before.map((n) => [n.id, n]))
  const changes = new Map<string, [string, unknown, unknown][]>()
  for (const node of after) {
    const was = old.get(node.id)
    if (!was || was === node) continue
    const keys = new Set([...Object.keys(was.data), ...Object.keys(node.data)])
    const changed = [...keys].filter((key) => !sameValue(was.data[key], node.data[key]))
    if (changed.length > 0) {
      changes.set(
        node.id,
        changed.map((key) => [key, was.data[key], node.data[key]])
      )
    }
  }
  return (nodes) =>
    changes.size === 0
      ? nodes
      : nodes.map((node) => {
          const due = changes.get(node.id)?.filter(([key, from]) => sameValue(node.data[key], from))
          if (!due || due.length === 0) return node
          const data = { ...node.data }
          for (const [key, , to] of due) {
            if (to === undefined) delete data[key]
            else data[key] = to
          }
          return { ...node, data }
        })
}
