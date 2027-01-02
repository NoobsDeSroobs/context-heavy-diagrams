// The editing operations and the questions about a diagram (the proof of concept for building one
// step by step).
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { validateFile } from '../../../resources/ai/skills/chd-diagrams/scripts/validate_chd.mjs'
import { createEmptyDiagram, parseDiagram, serializeDiagram } from '../diagram/index.ts'
import { describeDiagram, roomForLabel } from './inspect.ts'
import { layoutIssues } from '../layout/layoutIssues.ts'
import { applyOperations, OperationError } from './operations.ts'
import { applyNamed } from './testNames.mjs'

let counter = 0
const options = { newId: (prefix) => `${prefix}-${(counter += 1)}` }
const run = (diagram, ...ops) => applyNamed(applyOperations, diagram, ops, options)
const start = () => createEmptyDiagram()

// The result of a build is a valid file: serialised as the app does, it passes the validator.
function assertValid(diagram) {
  const dir = mkdtempSync(join(tmpdir(), 'chd-edit-'))
  try {
    const file = join(dir, 'd.chd')
    const text = serializeDiagram(diagram)
    assert.deepEqual(serializeDiagram(parseDiagram(text)), text, 'round-trips through the app')
    writeFileSync(file, text)
    const { errors } = validateFile(file)
    assert.deepEqual(errors, [])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('add_entity, add_container and add_text make elements with the editor defaults, and say what they made', () => {
  const { diagram, results } = run(
    start(),
    { op: 'add_entity', label: 'API', x: 10, y: 20 },
    { op: 'add_container', label: 'Billing', x: 200, y: 0 },
    { op: 'add_text', label: 'Note', x: 0, y: 300 }
  )
  assert.deepEqual(
    results.map((r) => [r.element.width, r.element.height]),
    [
      [120, 80],
      [320, 180],
      [120, 48]
    ]
  )
  assert.deepEqual(
    diagram.nodes.map((n) => n.type ?? 'entity'),
    ['entity', 'container', 'text']
  )
  assert.equal(results[0].element.type, undefined, 'the answer does not repeat what it was told')
  assert.equal(
    results[0].element.handles,
    undefined,
    'the four default connection points are implied'
  )
  assert.equal(results[0].element.parent, undefined)
  assert.equal(diagram.nodes.length, 3)
  assertValid(diagram)
})

test('a child is given in absolute coordinates and stored relative to its container', () => {
  const { diagram, results } = run(
    start(),
    { op: 'add_container', as: '$box', label: 'Box', x: 100, y: 50 },
    { op: 'add_entity', as: '$in', label: 'In', x: 130, y: 90, parent: 'box' }
  )
  assert.deepEqual(diagram.nodes[1].position, { x: 30, y: 40 })
  assert.equal(diagram.nodes[1].parentId, 'box')
  assert.equal(results[1].element.x, 130, 'the answer is absolute again')
  assert.equal(results[1].element.parent, 'box')
  assertValid(diagram)
})

test('connect picks the facing sides, checks handles and writes a labelled edge', () => {
  const base = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$b', label: 'B', x: 300, y: 0 },
    { op: 'add_entity', as: '$c', label: 'C', x: 0, y: 300 }
  ).diagram
  const { diagram, results } = run(
    base,
    { op: 'connect', from: 'a', to: 'b', label: 'requests', style: { lineStyle: 'dashed' } },
    { op: 'connect', from: 'a', to: 'c' }
  )
  assert.deepEqual([results[0].element.fromHandle, results[0].element.toHandle], ['right', 'left'])
  assert.deepEqual([results[1].element.fromHandle, results[1].element.toHandle], ['bottom', 'top'])
  assert.equal(diagram.edges[0].type, 'labeled')
  assert.equal(diagram.edges[0].style.lineStyle, 'dashed')
  assert.throws(
    () => run(base, { op: 'connect', from: 'a', to: 'b', fromHandle: 'cp-9' }),
    (error) =>
      error instanceof OperationError && /cp-9.*top, right, bottom, left/.test(error.message)
  )
  assert.throws(() => run(base, { op: 'connect', from: 'a', to: 'a' }), /two different/)
  assertValid(diagram)
})

test('a text or a line cannot be connected', () => {
  const base = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_text', as: '$t', label: 'T', x: 200, y: 0 }
  ).diagram
  assert.throws(
    () => run(base, { op: 'connect', from: 'a', to: 't' }),
    /text, which edges cannot join/
  )
})

test('a connection point is made by the tool, and a handle lets an edge use it in the same call', () => {
  const { diagram, results } = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$b', label: 'B', x: 300, y: 0 },
    { op: 'add_connection_point', id: '$b', side: 'left', offset: 0.25, as: '$high' },
    { op: 'connect', from: '$a', to: '$b', toHandle: '$high' }
  )
  assert.equal(results[2].pointId, 'cp-1')
  assert.equal(results[2].as, '$high')
  assert.equal(
    diagram.edges[0].targetHandle,
    'cp-1',
    'the handle is read as the point it stands for'
  )
  assert.throws(
    () =>
      run(diagram, {
        op: 'add_connection_point',
        id: 'b',
        side: 'top',
        offset: 0.5,
        pointId: 'mine'
      }),
    /leave out "pointId"/
  )
  assert.throws(
    () => run(diagram, { op: 'set_edge_handles', id: diagram.edges[0].id, toHandle: '$nope' }),
    /not a handle made earlier/
  )
})

test('add_connection_point keeps the side name valid for edges that already use it', () => {
  const base = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$b', label: 'B', x: 300, y: 0 },
    { op: 'connect', from: 'a', to: 'b' }
  ).diagram
  const { diagram, results } = run(base, {
    op: 'add_connection_point',
    id: 'a',
    side: 'right',
    offset: 0.2
  })
  assert.equal(results[0].pointId, 'cp-1')
  assert.deepEqual(results[0].element, { id: 'a' }, 'the answer does not repeat the element')
  assert.deepEqual(
    describeDiagram(diagram)
      .nodes[0].handles.filter((h) => h === 'right' || h === 'cp-1')
      .sort(),
    ['cp-1', 'right']
  )
  // As in the app, the side is respaced evenly; the offset only said which comes first (ADR 0175).
  const onRight = diagram.nodes
    .find((n) => n.id === 'a')
    .connectionPoints.filter((p) => p.side === 'right')
  assert.deepEqual(
    onRight.map((p) => [p.id, Math.round(p.offset * 1000) / 1000]),
    [
      ['cp-1', 0.333],
      ['right', 0.667]
    ]
  )
  assertValid(diagram)
  const moved = run(diagram, { op: 'connect', from: 'a', to: 'b', fromHandle: 'cp-1' })
  assert.equal(moved.results[0].element.fromHandle, 'cp-1')
})

test('move and reparent keep the absolute place, and a parent stays before its children', () => {
  const base = run(
    start(),
    { op: 'add_entity', as: '$e', label: 'E', x: 120, y: 120 },
    { op: 'add_container', as: '$c', label: 'C', x: 100, y: 100 }
  ).diagram
  const { diagram, results } = run(base, { op: 'reparent', id: 'e', parent: 'c' })
  assert.deepEqual(
    diagram.nodes.map((n) => n.id),
    ['c', 'e'],
    'the container now comes first'
  )
  assert.equal(results[0].element.x, 120, 'it did not jump')
  assert.deepEqual(diagram.nodes[1].position, { x: 20, y: 20 })
  const moved = run(diagram, { op: 'move', id: 'e', x: 150, y: 140 })
  assert.deepEqual(moved.diagram.nodes[1].position, { x: 50, y: 40 })
  const out = run(moved.diagram, { op: 'reparent', id: 'e', parent: null })
  assert.equal(out.diagram.nodes[1].parentId, undefined)
  assert.deepEqual(out.diagram.nodes[1].position, { x: 150, y: 140 })
  assert.throws(() => run(base, { op: 'reparent', id: 'c', parent: 'c' }), /inside itself/)
  assertValid(diagram)
})

test('remove drops the edges with an element and lifts what was inside a container', () => {
  const base = run(
    start(),
    { op: 'add_container', as: '$c', label: 'C', x: 100, y: 100 },
    { op: 'add_entity', as: '$in', label: 'In', x: 130, y: 130, parent: 'c' },
    { op: 'add_entity', as: '$out', label: 'Out', x: 600, y: 130 },
    { op: 'connect', as: '$e1', from: 'in', to: 'out' }
  ).diagram
  const { diagram, results } = run(base, { op: 'remove', id: 'c' })
  assert.deepEqual(results[0].removed, ['c'])
  const inside = diagram.nodes.find((n) => n.id === 'in')
  assert.equal(inside.parentId, undefined)
  assert.deepEqual(inside.position, { x: 130, y: 130 })
  const gone = run(base, { op: 'remove', id: 'out' })
  assert.deepEqual(gone.results[0].removed, ['out', 'e1'])
  assert.equal(gone.diagram.edges.length, 0)
  assertValid(diagram)
})

test('set_locked locks and unlocks elements, says which changed, and stores an unlocked one as nothing', () => {
  const base = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$b', label: 'B', x: 300, y: 0 }
  ).diagram
  const locked = run(base, { op: 'set_locked', ids: ['a', 'b'], locked: true })
  assert.deepEqual(locked.results[0], { op: 'set_locked', locked: true, changed: ['a', 'b'] })
  assert.deepEqual(
    locked.diagram.nodes.map((n) => n.locked),
    [true, true]
  )
  // one id may be given as "id", and an element already in that state is not listed again
  const again = run(locked.diagram, { op: 'set_locked', id: 'a', locked: true })
  assert.deepEqual(again.results[0].changed, [])
  const some = run(locked.diagram, { op: 'set_locked', ids: ['b', 'b'], locked: false })
  assert.deepEqual(some.results[0].changed, ['b'])
  assert.equal(
    'locked' in some.diagram.nodes[1],
    false,
    'an unlocked element carries no "locked" at all'
  )
  assert.equal(some.diagram.nodes[0].locked, true)
  // the handle of an element made earlier in the same call works as it does elsewhere
  const made = run(
    base,
    { op: 'add_text', as: '$t', label: 'T', x: 0, y: 200 },
    { op: 'set_locked', ids: ['t'], locked: true }
  )
  assert.deepEqual(made.results[1].changed, ['t'])
  assertValid(locked.diagram)
})

test('set_locked does not cascade unless it is told to, and inside reaches every depth', () => {
  const base = run(
    start(),
    { op: 'add_container', as: '$lane', label: 'Lane', x: 0, y: 0, width: 600, height: 400 },
    {
      op: 'add_container',
      as: '$inner',
      label: 'Inner',
      x: 20,
      y: 20,
      width: 300,
      height: 200,
      parent: 'lane'
    },
    { op: 'add_entity', as: '$deep', label: 'Deep', x: 40, y: 40, parent: 'inner' },
    { op: 'add_entity', as: '$out', label: 'Out', x: 900, y: 0 }
  ).diagram
  const own = run(base, { op: 'set_locked', ids: ['lane'], locked: true })
  assert.deepEqual(own.results[0].changed, ['lane'], 'only the container itself')
  const all = run(base, { op: 'set_locked', ids: ['lane'], locked: true, inside: true })
  assert.deepEqual(all.results[0].changed.sort(), ['deep', 'inner', 'lane'])
  assert.equal(all.diagram.nodes.find((n) => n.id === 'out').locked, undefined)
  const free = run(all.diagram, { op: 'set_locked', ids: ['lane'], locked: false, inside: true })
  assert.deepEqual(free.results[0].changed.sort(), ['deep', 'inner', 'lane'])
  assert.equal(
    free.diagram.nodes.some((n) => n.locked !== undefined),
    false
  )
})

test('set_locked refuses an edge, an unknown id, a missing or mistyped field', () => {
  const base = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$b', label: 'B', x: 300, y: 0 },
    { op: 'connect', as: '$e', from: 'a', to: 'b' }
  ).diagram
  assert.throws(() => run(base, { op: 'set_locked', ids: ['e'], locked: true }), /edge has no lock/)
  assert.throws(
    () => run(base, { op: 'set_locked', ids: ['nope'], locked: true }),
    /not an element/
  )
  assert.throws(() => run(base, { op: 'set_locked', ids: [], locked: true }), /at least one/)
  assert.throws(() => run(base, { op: 'set_locked', locked: true }), /either "ids"/)
  assert.throws(
    () => run(base, { op: 'set_locked', id: 'a', ids: ['b'], locked: true }),
    /either "ids"/
  )
  assert.throws(() => run(base, { op: 'set_locked', ids: ['a'] }), /"locked" must be true or false/)
  assert.throws(
    () => run(base, { op: 'set_locked', ids: ['a'], locked: 'yes' }),
    /"locked" must be true or false/
  )
  assert.throws(
    () => run(base, { op: 'set_locked', ids: ['a'], locked: true, inside: 1 }),
    /"inside" must be true or false/
  )
})

test('describeDiagram says which elements are locked', () => {
  const base = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$b', label: 'B', x: 300, y: 0 },
    { op: 'set_locked', ids: ['a'], locked: true }
  ).diagram
  const { nodes } = describeDiagram(base)
  assert.equal(nodes.find((n) => n.id === 'a').locked, true)
  assert.equal('locked' in nodes.find((n) => n.id === 'b'), false)
})

test('set_label and set_style change nodes and edges, check the fields and null removes one', () => {
  const base = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0, style: { fill: '#112233' } },
    { op: 'add_entity', as: '$b', label: 'B', x: 300, y: 0 },
    { op: 'connect', as: '$e', from: 'a', to: 'b' }
  ).diagram
  const { diagram } = run(
    base,
    { op: 'set_label', id: 'a', label: 'Alpha' },
    { op: 'set_label', id: 'e', label: 'reads' },
    { op: 'set_style', id: 'a', style: { stroke: '#abcdef', fill: null } },
    { op: 'set_style', id: 'e', style: { endMarker: 'diamond', animation: 'flow' } }
  )
  assert.equal(diagram.nodes[0].data.label, 'Alpha')
  assert.equal(diagram.edges[0].label, 'reads')
  assert.deepEqual(diagram.nodes[0].style, { stroke: '#abcdef' })
  assert.equal(diagram.edges[0].style.endMarker, 'diamond')
  assert.throws(
    () => run(base, { op: 'set_style', id: 'a', style: { animation: 'flow' } }),
    /not a style field/
  )
  assert.throws(
    () => run(base, { op: 'set_style', id: 'e', style: { endMarker: 'star' } }),
    /one of none/
  )
  assert.throws(
    () => run(base, { op: 'set_style', id: 'a', style: { fillOpacity: 200 } }),
    /at most 100/
  )
  assertValid(diagram)
})

test('set_style sets a label that follows its edge, with its offset, and checks them', () => {
  const base = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$b', label: 'B', x: 300, y: 0 },
    { op: 'connect', as: '$e', from: 'a', to: 'b', label: 'reads' }
  ).diagram
  const { diagram } = run(base, {
    op: 'set_style',
    id: 'e',
    style: { labelMode: 'following', labelOffset: -0.5 }
  })
  assert.equal(diagram.edges[0].style.labelMode, 'following')
  assert.equal(diagram.edges[0].style.labelOffset, -0.5)
  assertValid(diagram)
  assert.throws(
    () => run(base, { op: 'set_style', id: 'e', style: { labelMode: 'bent' } }),
    /one of horizontal, following/
  )
  assert.throws(
    () => run(base, { op: 'set_style', id: 'a', style: { labelMode: 'following' } }),
    /not a style field/
  )
})

test('add_line stores the points relative to the line and its bounding box', () => {
  const { diagram, results } = run(start(), {
    op: 'add_line',
    points: [
      { x: 100, y: 200 },
      { x: 160, y: 150, gravity: 0 },
      { x: 220, y: 200 }
    ]
  })
  assert.deepEqual(diagram.nodes[0].position, { x: 100, y: 150 })
  assert.deepEqual(diagram.nodes[0].data.points[0], { x: 0, y: 50 })
  assert.equal(results[0].element.x, 100)
  assert.throws(() => run(start(), { op: 'add_line', points: [{ x: 0, y: 0 }] }), /at least two/)
  assertValid(diagram)
})

test('set_edge_handles moves an edge to another connection point and keeps everything else', () => {
  const base = run(
    createEmptyDiagram(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$b', label: 'B', x: 300, y: 0 },
    { op: 'add_connection_point', id: 'b', side: 'left', offset: 0.25 },
    { op: 'connect', as: '$e', from: 'a', to: 'b', label: 'calls', tags: { owner: 'x' } }
  ).diagram
  const moved = run(base, { op: 'set_edge_handles', id: 'e', toHandle: 'cp-1' })
  const edge = moved.diagram.edges.find((e) => e.id === 'e')
  assert.equal(edge.targetHandle, 'cp-1')
  assert.equal(edge.sourceHandle, 'right')
  assert.equal(edge.label, 'calls')
  assert.deepEqual(moved.results[0].element.toHandle, 'cp-1')
  assert.throws(
    () => run(base, { op: 'set_edge_handles', id: 'e', toHandle: 'nope' }),
    /not a connection point of "b"/
  )
  assert.throws(() => run(base, { op: 'set_edge_handles', id: 'e' }), /fromHandle/)
  assert.throws(
    () => run(base, { op: 'set_edge_handles', id: 'a', toHandle: 'left' }),
    /not an edge/
  )
})

test('set_edge_points replaces, clears and explains when the routing would ignore the points', () => {
  const { diagram, results } = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$b', label: 'B', x: 400, y: 300 },
    { op: 'connect', as: '$e', from: 'a', to: 'b' },
    {
      op: 'set_edge_points',
      id: 'e',
      points: [
        { x: 300, y: 40.12345 },
        { x: 300, y: 340, gravity: 0 }
      ]
    }
  )
  const edge = diagram.edges[0]
  assert.deepEqual(edge.points, [
    { x: 300, y: 40.123 },
    { x: 300, y: 340, gravity: 0 }
  ])
  assert.match(results[3].notices[0], /ignored while the edge is routed as a plain curve/)
  assert.equal(results[3].element.points, 2)

  const routed = run(diagram, {
    op: 'set_edge_points',
    id: 'e',
    routing: 'smoothstep',
    points: [{ x: 300, y: 40 }]
  })
  assert.equal(routed.diagram.edges[0].style.routingStyle, 'smoothstep')
  assert.equal(routed.results[0].notices, undefined)
  assert.equal(routed.results[0].element.routing, 'smoothstep')
  assertValid(routed.diagram)

  const cleared = run(routed.diagram, { op: 'set_edge_points', id: 'e', points: [] })
  assert.equal('points' in cleared.diagram.edges[0], false)
  assert.equal(cleared.results[0].element.points, 0)
  assert.equal(describeDiagram(routed.diagram).edges[0].points.length, 1)

  assert.throws(() => run(diagram, { op: 'set_edge_points', id: 'a', points: [] }), /not an edge/)
  assert.throws(
    () => run(diagram, { op: 'set_edge_points', id: 'e', points: [{ x: 1 }] }),
    /numeric x and y/
  )
  assert.throws(() => run(diagram, { op: 'set_edge_points', id: 'e', points: 5 }), /must be a list/)
  assert.throws(
    () => run(diagram, { op: 'set_edge_points', id: 'e', points: [], routing: 'zigzag' }),
    /"routing" must be one of/
  )
})

test('a batch is all or nothing and the error names the operation', () => {
  const base = run(start(), { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 }).diagram
  const before = JSON.stringify(base)
  assert.throws(
    () =>
      run(
        base,
        { op: 'add_entity', as: '$b', label: 'B', x: 5, y: 5 },
        { op: 'move', id: 'nope', x: 1, y: 1 }
      ),
    (error) =>
      error instanceof OperationError &&
      error.index === 1 &&
      /operation 2: "nope"/.test(error.message)
  )
  assert.equal(JSON.stringify(base), before, 'the diagram it was given is untouched')
  assert.throws(
    () => run(base, { op: 'add_entity', id: 'a', x: 1, y: 1 }),
    /ids are made by the tool/
  )
  assert.throws(() => run(base, { op: 'dance' }), /unknown op "dance"/)
  assert.throws(
    () => run(base, { op: 'add_entity', label: 'X', x: 'a', y: 1 }),
    /"x" must be a number/
  )
  assert.throws(
    () => run(base, { op: 'add_entity', label: 'X', x: 1 }),
    /both "x" and "y", or neither/
  )
})

test('describeDiagram lists elements in absolute coordinates', () => {
  const { diagram } = run(
    start(),
    { op: 'add_container', as: '$c', label: 'C', x: 100, y: 100 },
    { op: 'add_entity', as: '$e', label: 'E', x: 140, y: 150, parent: 'c' }
  )
  const { nodes } = describeDiagram(diagram)
  assert.deepEqual(
    nodes.map((n) => [n.id, n.x, n.y, n.parent]),
    [
      ['c', 100, 100, undefined],
      ['e', 140, 150, 'c']
    ]
  )
})

test('roomForLabel gives the minimum and the target, by direction and end graphics', () => {
  const horizontal = roomForLabel({ label: 'reads from', direction: 'horizontal' })
  assert.deepEqual([horizontal.minimum, horizontal.target], [98, 114])
  const vertical = roomForLabel({ label: 'reads from', direction: 'vertical' })
  assert.ok(vertical.minimum < horizontal.minimum)
  const plain = roomForLabel({ label: 'reads from', direction: 'horizontal', endMarker: 'none' })
  assert.ok(plain.minimum < horizontal.minimum, 'no arrowhead needs less')
  const bold = roomForLabel({ label: 'reads from', direction: 'horizontal', bold: true })
  assert.ok(bold.minimum > horizontal.minimum)
})

test('layoutIssues finds a label without room, an overlap, an element sticking out and an edge over an element', () => {
  const { diagram } = run(
    start(),
    { op: 'add_container', as: '$c', label: 'C', x: 0, y: 400, width: 200, height: 100 },
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$dup', label: 'Dup', x: 60, y: 30 },
    { op: 'add_entity', as: '$b', label: 'B', x: 150, y: 0 },
    { op: 'add_entity', as: '$mid', label: 'Mid', x: 400, y: 0 },
    { op: 'add_entity', as: '$far', label: 'Far', x: 700, y: 0 },
    { op: 'add_entity', as: '$out', label: 'Out', x: 150, y: 450, parent: 'c' },
    { op: 'connect', as: '$near', from: 'a', to: 'b', label: 'reads from' },
    { op: 'connect', as: '$over', from: 'b', to: 'far', fromHandle: 'right', toHandle: 'left' }
  )
  const kinds = layoutIssues(diagram).map((issue) => issue.kind)
  assert.ok(kinds.includes('label-room'))
  assert.ok(kinds.includes('overlap'))
  assert.ok(kinds.includes('outside-container'))
  assert.ok(kinds.includes('edge-through-element'))
  const clean = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0 },
    { op: 'add_entity', as: '$b', label: 'B', x: 320, y: 0 },
    { op: 'connect', from: 'a', to: 'b', label: 'reads from' }
  ).diagram
  assert.deepEqual(layoutIssues(clean), [])
})

test('describeDiagram gives the styles only when asked for them', () => {
  const { diagram } = run(
    start(),
    { op: 'add_entity', as: '$a', label: 'A', x: 0, y: 0, style: { fill: '#ff0000' } },
    { op: 'add_entity', as: '$b', label: 'B', x: 300, y: 0 },
    {
      op: 'connect',
      as: '$e',
      from: 'a',
      to: 'b',
      style: { lineStyle: 'dashed', labelPosition: 0.3 }
    }
  )
  const plain = describeDiagram(diagram)
  assert.equal(plain.nodes[0].style, undefined)
  assert.equal(plain.edges[0].style, undefined)
  const styled = describeDiagram(diagram, { styles: true })
  assert.deepEqual(styled.nodes[0].style, { fill: '#ff0000' })
  assert.equal(styled.nodes[1].style, undefined, 'an element with no style has none to show')
  assert.deepEqual(styled.edges[0].style, { lineStyle: 'dashed', labelPosition: 0.3 })
})

test('layoutIssues finds a label that does not fit its own box, and leaves a fitting one alone', () => {
  const { diagram } = run(
    start(),
    { op: 'add_entity', as: '$ok', label: 'Orders', x: 0, y: 0 },
    {
      op: 'add_entity',
      as: '$tall',
      label: 'Handles every incoming request from the mobile app and the web app and the CLI',
      x: 200,
      y: 0,
      width: 120,
      height: 40
    },
    {
      op: 'add_entity',
      as: '$wide',
      label: 'AbsurdlyLongIdentifierNameWithoutBreaks',
      x: 400,
      y: 0,
      width: 100
    },
    { op: 'add_container', as: '$box', label: 'Container', x: 0, y: 200 }
  )
  const found = layoutIssues(diagram).filter((i) => i.kind === 'label-overflow')
  assert.deepEqual(found.map((i) => i.ids).sort(), [['tall'], ['wide']])
  assert.match(
    found.find((i) => i.ids[0] === 'tall').message,
    /needs about \d+px of height but the box is 40px high/
  )
  assert.match(
    found.find((i) => i.ids[0] === 'wide').message,
    /word "AbsurdlyLongIdentifierNameWithoutBreaks".*breaks in the middle/
  )
  const taller = run(diagram, { op: 'resize', id: 'tall', height: 160 }).diagram
  assert.equal(layoutIssues(taller).filter((i) => i.ids[0] === 'tall').length, 0)
})

test('moving a container takes the points of the edges between its children along, and leaves other edges alone', () => {
  const built = run(
    start(),
    { op: 'add_container', as: '$box', label: 'Box', x: 100, y: 100, width: 400, height: 300 },
    { op: 'add_entity', as: '$a', label: 'A', x: 120, y: 120 },
    { op: 'add_entity', as: '$b', label: 'B', x: 340, y: 120 },
    { op: 'add_entity', as: '$out', label: 'Out', x: 700, y: 120 },
    { op: 'reparent', id: 'a', parent: 'box' },
    { op: 'reparent', id: 'b', parent: 'box' },
    { op: 'connect', as: '$inside', from: 'a', to: 'b' },
    { op: 'connect', as: '$across', from: 'a', to: 'out' },
    { op: 'set_edge_points', id: 'inside', routing: 'step', points: [{ x: 200, y: 360 }] },
    { op: 'set_edge_points', id: 'across', routing: 'step', points: [{ x: 600, y: 80 }] }
  ).diagram
  const { diagram } = run(built, { op: 'move', id: 'box', x: 130, y: 90 })
  const points = (id) => diagram.edges.find((e) => e.id === id).points
  assert.deepEqual(points('inside'), [{ x: 230, y: 350 }])
  assert.deepEqual(points('across'), [{ x: 600, y: 80 }])
  assertValid(diagram)
})

test('a handle names what an operation makes, for the rest of that call only (ADR 0138)', () => {
  const { diagram, results } = applyOperations(
    start(),
    [
      { op: 'add_container', as: '$zone', label: 'Zone', x: 0, y: 0, width: 400, height: 300 },
      { op: 'add_entity', as: '$a', label: 'A', x: 20, y: 40, parent: '$zone' },
      { op: 'add_entity', as: '$b', label: 'B', x: 200, y: 40, parent: '$zone' },
      { op: 'connect', as: '$ab', from: '$a', to: '$b' },
      { op: 'set_label', id: '$ab', label: 'reads' },
      { op: 'add_visibility_set', name: 'Today' },
      { op: 'add_to_visibility_set', set: 'Today', ids: ['$a', '$ab'] }
    ],
    options
  )
  const [zone, a, b, ab] = results
  // The answer ties each handle to the id the tool made, which is what a later call must use.
  assert.deepEqual([zone.as, a.as, b.as, ab.as], ['$zone', '$a', '$b', '$ab'])
  assert.match(zone.element.id, /^container-/)
  assert.equal(diagram.nodes[1].parentId, zone.element.id)
  assert.equal(diagram.edges[0].source, a.element.id)
  assert.equal(diagram.edges[0].target, b.element.id)
  assert.equal(diagram.edges[0].label, 'reads')
  assert.equal(results[6].members.length, 2)
  // A handle is never saved: the file has no trace of one.
  assert.equal(JSON.stringify(diagram).includes('$'), false)
  assertValid(diagram)

  // Nor does it outlive the call: the next call must use the ids it was given.
  assert.throws(
    () => applyOperations(diagram, [{ op: 'move', id: '$a', x: 1, y: 1 }], options),
    /"\$a" is not a handle made earlier in this call/
  )
  assert.doesNotThrow(() =>
    applyOperations(diagram, [{ op: 'move', id: a.element.id, x: 1, y: 1 }], options)
  )
})

test('a handle must be made before it is used, once, and be written as a handle', () => {
  const made =
    (...ops) =>
    () =>
      applyOperations(start(), ops, options)
  assert.throws(
    made({ op: 'set_label', id: '$a', label: 'x' }, { op: 'add_entity', as: '$a', x: 0, y: 0 }),
    (error) =>
      error instanceof OperationError &&
      error.index === 0 &&
      /not a handle made earlier/.test(error.message)
  )
  assert.throws(
    made({ op: 'add_entity', as: '$a', x: 0, y: 0 }, { op: 'add_text', as: '$a', x: 0, y: 0 }),
    /"\$a" is already a handle in this call/
  )
  assert.throws(made({ op: 'add_entity', as: 'a', x: 0, y: 0 }), /"as" is "\$" and then/)
  assert.throws(made({ op: 'add_entity', as: '$a b', x: 0, y: 0 }), /"as" is "\$" and then/)
  assert.throws(made({ op: 'add_entity', id: 'a', x: 0, y: 0 }), /ids are made by the tool/)
  assert.throws(
    made({ op: 'add_entity', as: '$a', x: 0, y: 0 }, { op: 'connect', from: '$a', to: '$gone' }),
    /"\$gone" is not a handle/
  )
})

test('a legend entry takes a handle too, and nothing but its own call can use it', () => {
  const { diagram, results } = applyOperations(
    start(),
    [
      { op: 'add_legend_entry', as: '$data', kind: 'line', label: 'Data' },
      { op: 'set_legend_entry', id: '$data', label: 'Data flow' }
    ],
    options
  )
  assert.equal(results[0].as, '$data')
  assert.equal(diagram.legend[0].label, 'Data flow')
  assert.equal(diagram.legend[0].id, results[0].legendEntry.id)
})
