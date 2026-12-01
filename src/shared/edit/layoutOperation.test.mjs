// The `layout` operation: it places the elements named, as one level, and leaves the rest alone.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createEmptyDiagram } from '../diagram/index.ts'
import { describeDiagram, layoutIssues } from './inspect.ts'
import { applyOperations } from './operations.ts'
import { applyNamed } from './testNames.mjs'

let counter = 0
const options = { newId: (prefix) => `${prefix}-${(counter += 1)}` }
const run = (diagram, ...ops) => applyNamed(applyOperations, diagram, ops, options)
const entity = (id, x, y, extra = {}) => ({
  op: 'add_entity',
  as: `$${id}`,
  label: id,
  x,
  y,
  ...extra
})
const container = (id, x, y, extra = {}) => ({
  op: 'add_container',
  as: `$${id}`,
  label: id,
  x,
  y,
  width: 400,
  height: 300,
  ...extra
})
const connect = (id, from, to, extra = {}) => ({ op: 'connect', as: `$${id}`, from, to, ...extra })
const placeOf = (diagram, id) => describeDiagram(diagram).nodes.find((n) => n.id === id)
const kinds = (diagram) => layoutIssues(diagram).map((issue) => issue.kind)

test('the elements named are placed in layers that follow their edges', () => {
  const built = run(
    createEmptyDiagram(),
    entity('a', 500, 400),
    entity('b', 10, 10),
    entity('c', 300, 900),
    connect('e1', 'a', 'b'),
    connect('e2', 'a', 'c')
  ).diagram
  const { diagram, results } = run(built, { op: 'layout', ids: ['a', 'b', 'c'] })
  const [a, b, c] = ['a', 'b', 'c'].map((id) => placeOf(diagram, id))
  assert.ok(a.y + a.height < b.y)
  assert.equal(b.y, c.y)
  assert.ok(b.x + b.width < c.x)
  assert.deepEqual(
    results[0].placed.map((p) => p.id),
    ['a', 'b', 'c']
  )
  // The set keeps its top-left corner.
  assert.equal(Math.min(a.x, b.x, c.x), 10)
  assert.equal(Math.min(a.y, b.y, c.y), 10)
})

test('an element that is not named stays where it is', () => {
  const built = run(
    createEmptyDiagram(),
    entity('a', 0, 0),
    entity('b', 0, 0),
    entity('other', 700, 700)
  ).diagram
  const { diagram } = run(built, { op: 'layout', ids: ['a', 'b'] })
  assert.deepEqual(placeOf(diagram, 'other'), placeOf(built, 'other'))
})

test('"right" runs the layers across, and the gaps can be set', () => {
  const built = run(
    createEmptyDiagram(),
    entity('a', 0, 0),
    entity('b', 0, 0),
    connect('e', 'a', 'b')
  ).diagram
  const { diagram } = run(built, {
    op: 'layout',
    ids: ['a', 'b'],
    direction: 'right',
    layerGap: 200
  })
  const [a, b] = ['a', 'b'].map((id) => placeOf(diagram, id))
  assert.equal(b.x - (a.x + a.width), 200)
  assert.equal(a.y, b.y)
})

test('the children of a container are laid out inside it, and the container goes with its contents', () => {
  const built = run(
    createEmptyDiagram(),
    container('box', 100, 100),
    entity('a', 120, 120, { parent: 'box' }),
    entity('b', 120, 120, { parent: 'box' }),
    connect('e', 'a', 'b')
  ).diagram
  const inner = run(built, { op: 'layout', ids: ['a', 'b'] }).diagram
  const [a, b] = ['a', 'b'].map((id) => placeOf(inner, id))
  assert.equal(a.parent, 'box')
  assert.equal(Math.min(a.x, b.x), 120)
  assert.ok(a.y + a.height < b.y)

  const moved = run(inner, entity('lone', 900, 0), {
    op: 'layout',
    ids: ['box', 'lone'],
    direction: 'right'
  }).diagram
  const box = placeOf(moved, 'box')
  assert.equal(placeOf(moved, 'a').x - box.x, a.x - 100)
  assert.equal(placeOf(moved, 'b').y - box.y, b.y - 100)
})

test('elements at different levels are refused, and so are edges, lines and unknown ids', () => {
  const built = run(
    createEmptyDiagram(),
    container('box', 0, 0),
    entity('a', 10, 10, { parent: 'box' }),
    entity('b', 600, 600),
    connect('e', 'a', 'b'),
    {
      op: 'add_line',
      as: '$ln',
      points: [
        { x: 0, y: 700 },
        { x: 50, y: 740 }
      ]
    }
  ).diagram
  for (const op of [
    { op: 'layout', ids: ['a', 'b'] },
    { op: 'layout', ids: ['e'] },
    { op: 'layout', ids: ['ln'] },
    { op: 'layout', ids: ['nope'] },
    { op: 'layout', ids: [] },
    { op: 'layout' },
    { op: 'layout', ids: ['b'], direction: 'up' },
    { op: 'layout', ids: ['b'], gap: -1 }
  ]) {
    assert.throws(() => run(built, op), undefined, JSON.stringify(op))
  }
})

test('bend points that no longer fit are dropped and named; those that move along are kept', () => {
  const built = run(
    createEmptyDiagram(),
    entity('a', 0, 0),
    entity('b', 400, 0),
    entity('c', 0, 300),
    connect('e1', 'a', 'b'),
    connect('e2', 'a', 'c'),
    { op: 'set_edge_points', id: 'e1', points: [{ x: 200, y: 200 }], routing: 'step' }
  ).diagram
  const { diagram, results } = run(built, { op: 'layout', ids: ['a', 'b', 'c'] })
  assert.equal(diagram.edges.find((e) => e.id === 'e1').points, undefined)
  assert.match(results[0].notices[0], /e1/)
})

test('a call that adds, connects, lays out and routes leaves no overlap and no edge over an element', () => {
  const names = ['user', 'web', 'api', 'db', 'cache', 'ml', 'mail']
  const ops = [
    ...names.map((n) => entity(n, 0, 0)),
    connect('c1', 'user', 'web', { label: 'browses' }),
    connect('c2', 'web', 'api', { label: 'calls' }),
    connect('c3', 'api', 'db', { label: 'reads and writes' }),
    connect('c4', 'api', 'cache', { label: 'queues jobs' }),
    connect('c5', 'api', 'ml', { label: 'asks' }),
    connect('c6', 'ml', 'db', { label: 'embeddings' }),
    connect('c7', 'api', 'mail', { label: 'sends' }),
    { op: 'layout', ids: names },
    { op: 'route_edges' }
  ]
  const { diagram } = run(createEmptyDiagram(), ...ops)
  const bad = kinds(diagram).filter((k) => k === 'overlap' || k === 'edge-through-element')
  assert.deepEqual(bad, [])
})
