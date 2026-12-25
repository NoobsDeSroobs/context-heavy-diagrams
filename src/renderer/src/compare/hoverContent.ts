import type { Edge, Node } from '@xyflow/react'
import type { Classification } from '@shared/compare/classify'
import { describeHover as describe, type HoverCardContent } from '@shared/compare/hover'

export type { HoverCardContent }

function labelOf(nodes: Node[], id: string | undefined): string {
  const label = String(nodes.find((n) => n.id === id)?.data?.label ?? '').split('\n')[0]
  return label || id || '?'
}

// What the hover card says about the node or edge under the pointer on the canvas.
export function describeHover(
  c: Classification,
  id: string,
  nodes: Node[],
  edges: Edge[],
  matched: ReadonlySet<string>
): HoverCardContent | null {
  const node = nodes.find((n) => n.id === id)
  const edge = node ? undefined : edges.find((e) => e.id === id)
  if (node) {
    return describe(c, { kind: 'node', id, label: String(node.data?.label ?? '') }, matched)
  }
  if (!edge) return null
  return describe(
    c,
    {
      kind: 'edge',
      id,
      label: String(edge.data?.label ?? ''),
      ends: [labelOf(nodes, edge.source), labelOf(nodes, edge.target)]
    },
    matched
  )
}
