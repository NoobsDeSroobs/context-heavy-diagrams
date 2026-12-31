import { describe, expect, it } from 'vitest'
import type { Edge, Node } from '@xyflow/react'
import { emptyDiagramState, type DiagramState } from '../canvas/diagramStore'
import { compareStepSession } from './compareStep'

const node = (id: string, x: number, parentId?: string): Node => ({
  id,
  type: id === 'box' ? 'container' : 'entity',
  position: { x, y: 0 },
  width: 100,
  height: 50,
  data: { label: id },
  ...(parentId ? { parentId } : {})
})
const edge = (id: string, source: string, target: string): Edge => ({
  id,
  type: 'labeled',
  source,
  target,
  data: {}
})
const state = (nodes: Node[], edges: Edge[] = []): DiagramState => ({
  ...emptyDiagramState(),
  nodes,
  edges
})

describe('what a removed element is brought back from', () => {
  const base = state([node('a', 0), node('b', 300)])
  // Moved into a new container and connected, then removed.
  const before = state(
    [node('box', 1000), node('a', 10, 'box'), node('b', 300)],
    [edge('e', 'a', 'b')]
  )
  const next = state([node('box', 1000), node('b', 300)])
  const session = compareStepSession(
    { base, path: [base, before, next], notes: [] },
    // Only the ids of the diagram as it is now are read here.
    {
      version: 1,
      nodes: next.nodes.map((n) => ({
        id: n.id,
        type: 'entity',
        position: n.position,
        data: { label: n.id }
      })),
      edges: []
    },
    'd.chd'
  )

  it('is the last version that had it, with the connections it had then', () => {
    const held = session.restoreFrom!.a
    expect(held.nodes.map((n) => n.id).sort()).toEqual(['a', 'b', 'box'])
    expect(held.edges.map((e) => e.id)).toEqual(['e'])
    expect(Object.keys(session.restoreFrom!)).toEqual(['a'])
  })

  it('draws it at that place, on its own where its container is newer than the base', () => {
    const drawn = session.base.nodes.find((n) => n.id === 'a')!
    expect(drawn.position).toEqual({ x: 1010, y: 0 })
    expect(drawn.parentId).toBeUndefined()
  })
})
