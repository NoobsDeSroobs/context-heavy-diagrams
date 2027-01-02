import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Edge, Node } from '@xyflow/react'
import { createEmptyDiagram, parseDiagram, type DiagramFile } from '@shared/diagram'
import { layoutIssues } from '@shared/layout/layoutIssues'
import { tidySelection } from './tidy'

// The example diagrams as the canvas holds them, with the containers and texts taken out as a person
// does to tidy what is left, tidied, and judged by the same layout check the assistants use.
function load(name: string): { nodes: Node[]; edges: Edge[] } {
  const file = parseDiagram(readFileSync(join(__dirname, '../../../../examples', name), 'utf8'))
  const byId = new Map(file.nodes.map((n) => [n.id, n]))
  const absolute = (id: string): { x: number; y: number } => {
    const n = byId.get(id)!
    const up = n.parentId ? absolute(n.parentId) : { x: 0, y: 0 }
    return { x: n.position.x + up.x, y: n.position.y + up.y }
  }
  const kept = file.nodes.filter((n) => n.type === 'entity')
  const nodes: Node[] = kept.map((n) => ({
    id: n.id,
    type: 'entity',
    position: absolute(n.id),
    width: n.size?.width ?? 120,
    height: n.size?.height ?? 80,
    selected: true,
    data: { label: n.data.label, connectionPoints: n.connectionPoints }
  }))
  const ids = new Set(nodes.map((n) => n.id))
  const edges: Edge[] = file.edges
    .filter((e) => ids.has(e.source) && ids.has(e.target))
    .map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
      data: { label: e.label, style: e.style }
    }))
  return { nodes, edges }
}

function judged(nodes: Node[], edges: Edge[]): string[] {
  const diagram: DiagramFile = {
    ...createEmptyDiagram(),
    nodes: nodes.map((n) => ({
      id: n.id,
      type: 'entity',
      position: n.position,
      size: { width: n.width ?? 0, height: n.height ?? 0 },
      connectionPoints: n.data.connectionPoints as never,
      data: { label: String(n.data.label) }
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? undefined,
      targetHandle: e.targetHandle ?? undefined,
      label: e.data?.label as string | undefined,
      style: e.data?.style as never
    }))
  }
  return layoutIssues(diagram).map((i) => `${i.kind}: ${i.message}`)
}

describe('tidy up on the example diagrams', () => {
  // A hand-laid diagram has none of the problems the check reports; tidying it may leave a few, never many.
  it.each(['immich-c4/Containers.chd', 'immich-c4/Context.chd'])(
    '%s, with its containers and texts taken out',
    (name) => {
      const { nodes, edges } = load(name)
      const before = judged(nodes, edges)
      const result = tidySelection(nodes, edges, {})
      expect(result.ok).toBe(true)
      if (!result.ok) return
      const after = judged(result.nodes, result.edges)
      expect(after.length, after.join(' | ')).toBeLessThanOrEqual(before.length + 2)
    }
  )

  it('Containers: the identity provider and the libraries stand above and below the server, on its line', () => {
    const { nodes, edges } = load('immich-c4/Containers.chd')
    const result = tidySelection(nodes, edges, {})
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const centre = (label: string): { x: number; y: number } => {
      const n = result.nodes.find((m) => m.data.label === label) as Node
      return { x: n.position.x + (n.width ?? 0) / 2, y: n.position.y + (n.height ?? 0) / 2 }
    }
    const server = centre('immich-server')
    expect(centre('OIDC provider').x).toBe(server.x)
    expect(centre('External libraries').x).toBe(server.x)
    expect(centre('OIDC provider').y).toBeLessThan(server.y)
    expect(centre('External libraries').y).toBeGreaterThan(server.y)
    const ml = result.nodes.find((m) => m.data.label === 'PostgreSQL') as Node
    expect(ml.position.x).toBeGreaterThan(server.x)
  })
})
