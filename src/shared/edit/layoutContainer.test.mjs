// `layout` inside a container: the container grows to hold what was laid out, and the whole recipe an
// assistant is given for a container diagram works in one call.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createEmptyDiagram } from '../diagram/index.ts'
import { describeDiagram } from './inspect.ts'
import { layoutIssues } from '../layout/layoutIssues.ts'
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

test('nested: true lays out every level in one call, deepest first, and the containers hold what is in them', () => {
  const { diagram } = run(
    createEmptyDiagram(),
    { op: 'add_container', as: '$outer', label: 'Outer' },
    { op: 'add_container', as: '$inner', label: 'Inner', parent: '$outer' },
    entity('$a', 'A', { parent: '$inner' }),
    entity('$b', 'B', { parent: '$inner' }),
    entity('$c', 'C', { parent: '$inner' }),
    entity('$d', 'D', { parent: '$outer' }),
    entity('$user', 'User'),
    edge('$user', '$a', 'uses'),
    edge('$a', '$b', 'then'),
    edge('$b', '$c', 'then'),
    edge('$c', '$d', 'ends in'),
    { op: 'layout', all: true, nested: true, direction: 'right' }
  )
  const kinds = layoutIssues(diagram).map((i) => i.kind)
  for (const bad of ['overlap', 'outside-container']) {
    assert.ok(!kinds.includes(bad), `${bad}: ${kinds.join(', ')}`)
  }
  const [a, b, c] = ['a', 'b', 'c'].map((id) => placeOf(diagram, id))
  assert.ok(a.x < b.x && b.x < c.x, 'a, b and c run left to right inside the inner container')
  const inner = placeOf(diagram, 'inner')
  assert.ok(c.x + c.width + 30 <= inner.x + inner.width)
  const outer = placeOf(diagram, 'outer')
  assert.ok(inner.x + inner.width + 30 <= outer.x + outer.width)
  assert.ok(
    placeOf(diagram, 'user').x + 120 < outer.x,
    'the user stands left of the outer container'
  )
})

test('what is locked, and what is inside a locked container, stays where it is', () => {
  const { diagram, results } = run(
    createEmptyDiagram(),
    { op: 'add_container', as: '$lane', label: 'Lane', x: 0, y: 0, width: 400, height: 300 },
    entity('$in1', 'In one', { parent: '$lane', x: 20, y: 40 }),
    entity('$in2', 'In two', { parent: '$lane', x: 20, y: 200 }),
    entity('$x', 'X', { x: 600, y: 500 }),
    entity('$y', 'Y', { x: 100, y: 800 }),
    edge('$in1', '$in2', 'a'),
    edge('$x', '$y', 'b'),
    edge('$x', '$in1', 'c'),
    { op: 'set_locked', ids: ['$lane'], locked: true, inside: true },
    { op: 'layout', all: true, nested: true, direction: 'down' }
  )
  for (const id of ['lane', 'in1', 'in2']) {
    const now = placeOf(diagram, id)
    assert.deepEqual([now.x, now.y], id === 'lane' ? [0, 0] : id === 'in1' ? [20, 40] : [20, 200])
  }
  assert.deepEqual([placeOf(diagram, 'lane').width, placeOf(diagram, 'lane').height], [400, 300])
  assert.notDeepEqual([placeOf(diagram, 'x').x, placeOf(diagram, 'x').y], [600, 500])
  const lane = placeOf(diagram, 'lane')
  for (const id of ['x', 'y']) {
    const box = placeOf(diagram, id)
    const clear =
      box.x >= lane.x + lane.width ||
      box.y >= lane.y + lane.height ||
      box.x + box.width <= lane.x ||
      box.y + box.height <= lane.y
    assert.ok(clear, `${id} keeps clear of the locked lane`)
  }
  const notices = results.flatMap((r) => r.notices ?? [])
  assert.ok(
    notices.some((n) => /locked/.test(n)),
    notices.join(' | ')
  )
})

test('a locked container that holds everything the edges reach is an anchor: the rest is laid out around it', () => {
  const { diagram } = run(
    createEmptyDiagram(),
    {
      op: 'add_container',
      as: '$system',
      label: 'System',
      x: 400,
      y: 100,
      width: 500,
      height: 300
    },
    entity('$app', 'App', { parent: '$system', x: 420, y: 140 }),
    entity('$db', 'Db', { parent: '$system', x: 420, y: 260 }),
    entity('$user', 'User', { x: 1000, y: 700 }),
    entity('$mail', 'Mail', { x: 20, y: 800 }),
    edge('$user', '$app', 'uses'),
    edge('$app', '$mail', 'sends through'),
    { op: 'set_locked', ids: ['$system'], locked: true, inside: true },
    { op: 'layout', all: true, nested: true, direction: 'right' }
  )
  const system = placeOf(diagram, 'system')
  assert.deepEqual([system.x, system.y, system.width, system.height], [400, 100, 500, 300])
  const user = placeOf(diagram, 'user')
  const mail = placeOf(diagram, 'mail')
  assert.ok(user.x + user.width <= system.x, 'the user, the source, stands before the system')
  assert.ok(mail.x >= system.x + system.width, 'the mail server stands after it')
})
