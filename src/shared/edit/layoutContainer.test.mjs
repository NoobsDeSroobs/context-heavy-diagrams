// `layout` inside a container: the container grows to hold what was laid out, and the whole recipe an
// assistant is given for a container diagram works in one call.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createEmptyDiagram } from '../diagram/index.ts'
import { describeDiagram, layoutIssues } from './inspect.ts'
import { applyOperations } from './operations.ts'
import { applyNamed } from './testNames.mjs'

let counter = 0
const options = { newId: (prefix) => `${prefix}-${(counter += 1)}`, notesFolder: 'notes' }
const run = (diagram, ...ops) => applyNamed(applyOperations, diagram, ops, options)
const entity = (as, label, extra = {}) => ({ op: 'add_entity', as, label, ...extra })
const edge = (from, to, label) => ({ op: 'connect', from, to, label })
const placeOf = (diagram, id) => describeDiagram(diagram).nodes.find((n) => n.id === id)

test('a container grows to hold what layout put inside it, and never shrinks', () => {
  const { diagram } = run(
    createEmptyDiagram(),
    { op: 'add_container', as: '$box', label: 'Box', x: 0, y: 0, width: 200, height: 100 },
    entity('$a', 'A', { parent: '$box' }),
    entity('$b', 'B', { parent: '$box' }),
    entity('$c', 'C', { parent: '$box' }),
    edge('$a', '$b', 'one'),
    edge('$b', '$c', 'two'),
    { op: 'layout', all: true, parent: '$box', direction: 'right' }
  )
  const box = placeOf(diagram, 'box')
  for (const id of ['a', 'b', 'c']) {
    const child = placeOf(diagram, id)
    assert.ok(child.x + child.width + 30 <= box.x + box.width, `${id} fits with a margin`)
    assert.ok(child.y + child.height + 30 <= box.y + box.height)
  }
  assert.deepEqual(
    layoutIssues(diagram).filter((i) => i.kind === 'outside-container'),
    []
  )
  const roomy = run(
    createEmptyDiagram(),
    { op: 'add_container', as: '$big', label: 'Big', x: 0, y: 0, width: 2000, height: 1500 },
    entity('$a', 'A', { parent: '$big' }),
    entity('$b', 'B', { parent: '$big' }),
    edge('$a', '$b', 'x'),
    { op: 'layout', all: true, parent: '$big' }
  ).diagram
  assert.deepEqual([placeOf(roomy, 'big').width, placeOf(roomy, 'big').height], [2000, 1500])
})

test('the recipe for a container diagram: add, connect, lay out inside, lay out the top, route', () => {
  const inside = [
    ['$mobile', 'Mobile App (Flutter)'],
    ['$web', 'Web App (SvelteKit)'],
    ['$server', 'Server (NestJS)'],
    ['$ml', 'ML Service (FastAPI)'],
    ['$db', 'Database (PostgreSQL)'],
    ['$queue', 'Job Queue (Valkey)']
  ]
  const { diagram, results } = run(
    createEmptyDiagram(),
    { op: 'add_container', as: '$immich', label: 'Immich' },
    ...inside.map(([as, label]) => entity(as, label, { parent: '$immich' })),
    entity('$user', 'User'),
    entity('$mail', 'Email server'),
    edge('$user', '$mobile', 'backs up photos with'),
    edge('$user', '$web', 'browses photos in'),
    edge('$mobile', '$server', 'calls the REST API'),
    edge('$web', '$server', 'calls the REST API'),
    edge('$server', '$db', 'reads and writes metadata in'),
    edge('$server', '$queue', 'queues jobs in'),
    edge('$server', '$ml', 'asks for recognition from'),
    edge('$server', '$mail', 'sends notifications through'),
    { op: 'set_note', id: '$server', text: 'The API and the job workers.' },
    { op: 'layout', all: true, parent: '$immich', direction: 'right' },
    { op: 'layout', all: true, direction: 'right' },
    { op: 'route_edges' }
  )
  // Nothing is left unplaced, nothing sticks out, and no edge runs across an element.
  assert.equal(
    results.flatMap((r) => r.notices ?? []).filter((n) => /made without x and y/.test(n)).length,
    0
  )
  const kinds = layoutIssues(diagram).map((i) => i.kind)
  for (const bad of ['overlap', 'outside-container', 'edge-through-element']) {
    assert.ok(!kinds.includes(bad), `${bad}: ${kinds.join(', ')}`)
  }
  assert.equal(diagram.edges.length, 8)
})
