import { describe, expect, it } from 'vitest'
import { emptyDiagramState, type DiagramState } from '../canvas/diagramStore'
import { shownDiagram } from './shown'

const node = (id: string, extra: object = {}): DiagramState['nodes'][number] => ({
  id,
  type: 'entity',
  position: { x: 0, y: 0 },
  data: { label: id },
  ...extra
})

describe('shownDiagram', () => {
  it('leaves out what is hidden and the stories, and changes nothing in the state', () => {
    const state: DiagramState = {
      ...emptyDiagramState(),
      nodes: [
        node('shown', { measured: { width: 120, height: 80 } }),
        node('hidden', { data: { label: 'hidden', visibilitySetIds: ['s'] } })
      ],
      visibilitySets: [{ id: 's', name: 'Proposed' }],
      stories: [{ id: 'story', name: 'Story', steps: [] }]
    }
    const before = structuredClone(state)

    const diagram = shownDiagram(state, new Set(['s']))

    expect(diagram.nodes.map((n) => n.id)).toEqual(['shown'])
    expect(diagram.nodes[0].size).toEqual({ width: 120, height: 80 })
    expect(diagram.stories).toBeUndefined()
    expect(state).toEqual(before)
  })
})
