import { describe, expect, it } from 'vitest'
import type { Edge, Node } from '@xyflow/react'
import { emptyDiagramState, type DiagramState } from './diagramStore'
import { paintedOver, stepShow, type StepShow } from './stepShow'

const node = (id: string, x: number, data: Record<string, unknown> = {}): Node => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  width: 100,
  height: 50,
  data: { label: id, ...data }
})
const edge = (data: Record<string, unknown> = {}): Edge => ({
  id: 'e',
  type: 'labeled',
  source: 'a',
  target: 'b',
  data
})

const state = (nodes: Node[], edges: Edge[] = []): DiagramState => ({
  ...emptyDiagramState(),
  nodes,
  edges
})
const show = (
  before: DiagramState,
  after: DiagramState,
  noted: string[] = [],
  highlights = 0
): StepShow =>
  stepShow(
    before,
    after,
    new Set(noted),
    () => false,
    (item) => paintedOver(item, highlights)
  )

describe('what undo has to show', () => {
  it('flashes an element or connection whose change is not drawn', () => {
    const before = state([node('a', 0, { linkedDiagram: 'x.chd' }), node('b', 300)], [edge()])
    const after = state(
      [node('a', 0), node('b', 300, { metadata: { owner: { value: 'me' } } })],
      [edge({ metadata: { owner: { value: 'me' } } })]
    )
    expect(show(before, after).flash).toEqual(['a', 'b', 'e'])
  })

  it('leaves alone what can be seen to change, come or go', () => {
    const before = state([node('a', 0), node('b', 300)])
    const after = state([node('a', 40, { style: { fill: '#f00' } }), node('c', 600)])
    expect(show(before, after).flash).toEqual([])
  })

  it('flashes a border or line colour that a highlight or the selection paints over', () => {
    const red = { style: { stroke: '#f00' } }
    const before = state([node('a', 0), node('b', 300)], [edge()])
    const after = state([node('a', 0, red), node('b', 300)], [{ ...edge(red), selected: true }])
    expect(show(before, after).flash).toEqual(['e'])
    expect(show(before, after, [], 1).flash).toEqual(['a', 'e'])
    expect(show(before, after, [], 2).flash).toEqual(['e'])
    const filled = state([node('a', 0, { style: { fill: '#f00' } }), node('b', 300)], [edge()])
    expect(show(before, filled, [], 1).flash).toEqual([])
  })

  it('flashes an element for its note text, which is not in the diagram', () => {
    const same = state([node('a', 0)])
    expect(show(same, same, ['a']).flash).toEqual(['a'])
  })

  it('knows where a removed element was, inside its container', () => {
    const before = state([node('box', 1000), { ...node('a', 10), parentId: 'box' }])
    const shown = show(before, state([node('box', 1000)]))
    expect(shown.now).toEqual([{ x: 1010, y: 0, width: 100, height: 50 }])
  })

  it('passes over what a visibility set hides', () => {
    const before = state([node('a', 0, { notes: 'a.md' })])
    const shown = stepShow(
      before,
      state([node('a', 0)]),
      new Set(),
      () => true,
      () => []
    )
    expect(shown).toEqual({ flash: [], seen: [], now: [] })
  })
})
