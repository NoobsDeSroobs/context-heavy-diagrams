// Run with `npm test`. The size of a diagram as the canvas counts it for its limit.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diagramSize } from './diagramSize.ts'

test('an empty diagram has no elements', () => {
  const size = diagramSize([], [])
  assert.equal(size.elements, 0)
  assert.equal(size.hidden, 0)
})

test('nodes and edges are counted by kind, and the kinds add up to the elements', () => {
  const size = diagramSize(
    [
      { type: 'entity' },
      { type: 'entity' },
      { type: 'container' },
      { type: 'text' },
      { type: 'line' },
      { type: 'stencil' },
      { type: 'from-a-newer-version' },
      { type: undefined }
    ],
    [{}, {}, {}]
  )
  assert.equal(size.entities, 2)
  assert.equal(size.containers, 1)
  assert.equal(size.texts, 1)
  assert.equal(size.lines, 1)
  assert.equal(size.stencils, 1)
  assert.equal(size.otherNodes, 2)
  assert.equal(size.edges, 3)
  assert.equal(size.elements, 11)
  assert.equal(
    size.entities +
      size.containers +
      size.texts +
      size.lines +
      size.stencils +
      size.otherNodes +
      size.edges,
    size.elements
  )
})

test('what a visibility set hides is counted apart, nodes and edges alike', () => {
  const size = diagramSize(
    [{ type: 'entity', hidden: true }, { type: 'entity', hidden: false }, { type: 'container' }],
    [{ hidden: true }, {}]
  )
  assert.equal(size.hidden, 2)
  assert.equal(size.elements, 3)
  assert.equal(size.entities, 1)
  assert.equal(size.edges, 1)
})

test('a hidden element adds nothing to the weights', () => {
  const size = diagramSize(
    [{ type: 'entity', hidden: true, data: { notes: 'a.md', linkedDiagram: 'b.chd' } }],
    [{ hidden: true, data: { points: [{ x: 1, y: 2 }] } }]
  )
  assert.equal(size.withNotes, 0)
  assert.equal(size.withLinks, 0)
  assert.equal(size.edgesWithBendPoints, 0)
})

test('notes, links, icons and reference images are counted when there is one', () => {
  const size = diagramSize(
    [
      { type: 'entity', data: { notes: 'a.md', linkedDiagram: 'b.chd', icons: { tl: {} } } },
      { type: 'container', data: { references: ['r.png'] } },
      { type: 'entity', data: { notes: '', linkedDiagram: '', icons: {}, references: [] } },
      { type: 'text' }
    ],
    []
  )
  assert.equal(size.withNotes, 1)
  assert.equal(size.withLinks, 1)
  assert.equal(size.withIcons, 1)
  assert.equal(size.withReferences, 1)
})

test('edges with bend points and animated edges are counted', () => {
  const size = diagramSize(
    [],
    [
      { data: { points: [{ x: 0, y: 0 }] } },
      { data: { points: [] } },
      { data: { style: { animation: 'flow' } } },
      { data: { style: { animation: 'pulse' }, points: [{ x: 1, y: 1 }] } },
      { data: { style: { animation: 'from-a-newer-version' } } },
      {}
    ]
  )
  assert.equal(size.edgesWithBendPoints, 2)
  assert.equal(size.animatedEdges, 2)
})
