import { describe, expect, it } from 'vitest'
import type { Edge, Node } from '@xyflow/react'
import { emptyDiagramState, type DiagramState } from '../canvas/diagramStore'
import { changedFields } from '../canvas/savedState'
import { describeVersion } from './describeVersion'

const node = (id: string, label: string, extra: Partial<Node> = {}): Node => ({
  id,
  type: 'entity',
  position: { x: 0, y: 0 },
  ...extra,
  data: { label, ...extra.data }
})

const edge = (id: string, extra: Partial<Edge> = {}): Edge => ({
  id,
  source: 'a',
  target: 'b',
  type: 'labeled',
  ...extra
})

const state = (change: Partial<DiagramState> = {}): DiagramState => ({
  ...emptyDiagramState(),
  nodes: [node('a', 'Billing'), node('b', 'Ticketing')],
  edges: [edge('e1')],
  ...change
})

const told = (change: Partial<DiagramState>): string => {
  const before = state()
  const after = { ...before, ...change }
  return describeVersion(before, after, changedFields(before, after))
}

const [a, b] = state().nodes

describe('the words for a step', () => {
  it('names what was added or removed, counting the connections that came along', () => {
    expect(told({ nodes: [a, b, node('c', 'Mail')] })).toBe('Added “Mail”')
    expect(told({ nodes: [a, b, node('c', ''), node('d', '')] })).toBe('Added 2 elements')
    expect(told({ nodes: [a, b, node('c', '')] })).toBe('Added an entity')
    expect(told({ edges: [] })).toBe('Removed a connection')
    expect(told({ nodes: [b], edges: [] })).toBe('Removed “Billing” and 1 connection')
  })

  it('tells a rename by both names', () => {
    expect(told({ nodes: [node('a', 'Invoicing'), b] })).toBe('Renamed “Billing” to “Invoicing”')
    expect(told({ nodes: [{ ...node('a', 'Invoicing'), width: 200 }, b] })).toBe(
      'Renamed “Billing” to “Invoicing”'
    )
    expect(told({ edges: [edge('e1', { data: { label: 'calls' } })] })).toBe('Relabelled “calls”')
  })

  it('tells what was done to elements', () => {
    const moved = { ...a, position: { x: 9, y: 0 } }
    expect(told({ nodes: [moved, b] })).toBe('Moved “Billing”')
    expect(told({ nodes: [{ ...moved, width: 200 }, b] })).toBe('Resized “Billing”')
    expect(told({ nodes: [{ ...a, data: { ...a.data, style: { fill: 'red' } } }, b] })).toBe(
      'Restyled “Billing”'
    )
    expect(told({ nodes: [{ ...a, data: { ...a.data, locked: true } }, b] })).toBe(
      'Changed “Billing”'
    )
    expect(told({ edges: [edge('e1', { source: 'b', target: 'a' })] })).toBe(
      'Reconnected a connection'
    )
  })

  it('leaves the bend points carried along by a move to the move', () => {
    expect(
      told({
        nodes: [{ ...a, position: { x: 9, y: 0 } }, b],
        edges: [edge('e1', { data: { points: [{ x: 1, y: 1 }] } })]
      })
    ).toBe('Moved “Billing”')
  })

  it('names the part of the diagram for anything else', () => {
    expect(told({ stories: [{ id: 's' } as never] })).toBe('Changed stories')
    expect(told({ stories: [{ id: 's' } as never], legend: [{ id: 'l' } as never] })).toBe(
      'Changed the legend and more'
    )
  })

  it('says so when only the order of the elements changed', () => {
    expect(told({ nodes: [b, a] })).toBe('Reordered elements')
  })
})
