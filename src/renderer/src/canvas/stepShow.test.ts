import { describe, expect, it } from 'vitest'
import type { Edge, Node } from '@xyflow/react'
import { emptyDiagramState, type DiagramState } from './diagramStore'
import { stepShow, type StepShow } from './stepShow'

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
const show = (before: DiagramState, after: DiagramState, noted: string[] = []): StepShow =>
  stepShow(before, after, new Set(noted), () => false)

describe('what undo has to show', () => {
  it('flashes every element and connection the step changed or brought back', () => {
    const before = state([node('a', 0), node('b', 300)])
    const after = state([node('a', 40), node('b', 300), node('c', 600)], [edge()])
    expect(show(before, after).flash).toEqual(['a', 'c', 'e'])
  })

  it('has nothing to flash for what is gone', () => {
    const before = state([node('a', 0), node('b', 300)], [edge()])
    expect(show(before, state([node('a', 0)])).flash).toEqual([])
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
    const shown = stepShow(before, state([node('a', 0)]), new Set(), () => true)
    expect(shown).toEqual({ flash: [], seen: [], now: [] })
  })
})
