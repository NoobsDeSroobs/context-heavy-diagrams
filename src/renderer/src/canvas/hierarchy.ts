import type { Node } from '@xyflow/react'
import { absolutePosition, subtractPosition } from '../nodes/nodePosition'

export function sortNodesForHierarchy(nodes: Node[]): Node[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const placed = new Set<string>()
  const visiting = new Set<string>()
  const result: Node[] = []
  const visit = (node: Node): void => {
    if (placed.has(node.id) || visiting.has(node.id)) return
    visiting.add(node.id)
    const parent = node.parentId ? byId.get(node.parentId) : undefined
    if (parent) visit(parent)
    visiting.delete(node.id)
    placed.add(node.id)
    result.push(node)
  }
  nodes.forEach(visit)
  return result
}

// The container that something put at this place belongs to: of those that hold all of it, the
// innermost, and of those that do not hold each other, the one on top. A point has no size.
export function containerHolding(
  place: { x: number; y: number; width?: number; height?: number },
  containers: Node[],
  byId: Map<string, Node>
): Node | undefined {
  type Box = { left: number; top: number; right: number; bottom: number }
  const holds = (outer: Box, inner: Box): boolean =>
    outer.left <= inner.left &&
    outer.top <= inner.top &&
    outer.right >= inner.right &&
    outer.bottom >= inner.bottom
  const box = (x: number, y: number, width = 0, height = 0): Box => ({
    left: x,
    top: y,
    right: x + width,
    bottom: y + height
  })
  const target = box(place.x, place.y, place.width, place.height)
  const holding = containers
    .map((node) => {
      const at = absolutePosition(node, byId)
      return { node, box: box(at.x, at.y, node.width, node.height) }
    })
    .filter((c) => holds(c.box, target))
  const zIndexOf = (node: Node): number => (node.data?.zIndex as number | undefined) ?? 0
  return holding
    .filter((c) => !holding.some((other) => holds(c.box, other.box) && !holds(other.box, c.box)))
    .sort((a, b) => zIndexOf(b.node) - zIndexOf(a.node))[0]?.node
}

// Load-time repair of a corrupt container hierarchy (ADR 0012). Runs once per
// load, before the nodes reach React Flow — an in-session edit can't produce
// either of these states (every parentId write is guarded). Silent, but each
// class of repair returns a note for the Diagnostics panel. `.chd` unchanged;
// the file self-heals on the next save.
//  - dangling parentId (points at a node not in the file): dropped. The
//    position numbers are kept and reinterpreted as absolute — the real
//    parent is gone, nothing better is recoverable.
//  - parent cycle: the link at the cycle's entry node is cut.
export function healHierarchy(nodes: Node[]): { nodes: Node[]; notes: string[] } {
  const stripParentId = (n: Node): Node => {
    const copy = { ...n }
    delete copy.parentId
    return copy
  }
  const ids = new Set(nodes.map((n) => n.id))
  let danglingCount = 0
  let healed = nodes.map((n) => {
    if (n.parentId && !ids.has(n.parentId)) {
      danglingCount += 1
      return stripParentId(n)
    }
    return n
  })

  let cycleCount = 0
  for (;;) {
    const byId = new Map(healed.map((n) => [n.id, n]))
    let entry: string | null = null
    for (const n of healed) {
      const seen = new Set<string>()
      let cur: string | undefined = n.id
      while (cur) {
        if (seen.has(cur)) {
          entry = cur
          break
        }
        seen.add(cur)
        cur = byId.get(cur)?.parentId
      }
      if (entry) break
    }
    if (!entry) break
    healed = healed.map((n) => (n.id === entry ? stripParentId(n) : n))
    cycleCount += 1
  }

  const notes: string[] = []
  if (danglingCount > 0) {
    notes.push(
      `Removed ${danglingCount} node reference${danglingCount === 1 ? '' : 's'} to a container that isn't in this file.`
    )
  }
  if (cycleCount > 0) {
    notes.push(
      `Broke ${cycleCount} circular container nesting relationship${cycleCount === 1 ? '' : 's'}.`
    )
  }
  return { nodes: healed, notes }
}

// Deleting a container promotes its children to the container's own parent
// (or top-level) rather than deleting them too — see ADR 0012.
export function removeContainerReparenting(nodes: Node[], containerId: string): Node[] {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const container = byId.get(containerId)
  if (!container) return nodes
  const newParentId = container.parentId
  const newParentAbs = newParentId ? absolutePosition(byId.get(newParentId)!, byId) : undefined
  const updated = nodes
    .filter((n) => n.id !== containerId)
    .map((n) => {
      if (n.parentId !== containerId) return n
      const abs = absolutePosition(n, byId)
      const position = newParentAbs ? subtractPosition(abs, newParentAbs) : abs
      return { ...n, parentId: newParentId, position }
    })
  return sortNodesForHierarchy(updated)
}
