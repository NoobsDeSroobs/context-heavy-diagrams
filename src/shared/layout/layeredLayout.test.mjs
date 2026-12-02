// The layered layout: a pure function from sizes and links to positions.
import assert from 'node:assert/strict'
import test from 'node:test'
import { layerGapForEdges } from './labelGap.ts'
import { layeredLayout, layeredLayoutInPlace } from './layeredLayout.ts'

const box = (id, width = 100, height = 60) => ({ id, width, height })
const link = (from, to) => ({ from, to })

const overlap = (a, b, items, spots) => {
  const ra = items.find((i) => i.id === a)
  const rb = items.find((i) => i.id === b)
  const pa = spots.get(a)
  const pb = spots.get(b)
  return (
    pa.x < pb.x + rb.width &&
    pb.x < pa.x + ra.width &&
    pa.y < pb.y + rb.height &&
    pb.y < pa.y + ra.height
  )
}
const assertNoOverlap = (items, spots) => {
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      assert.ok(
        !overlap(items[i].id, items[j].id, items, spots),
        `${items[i].id} overlaps ${items[j].id}`
      )
    }
  }
}

test('a chain runs down, one layer after another, on one centre line', () => {
  const items = [box('a'), box('b'), box('c')]
  const spots = layeredLayout(items, [link('a', 'b'), link('b', 'c')])
  assert.ok(spots.get('a').y < spots.get('b').y && spots.get('b').y < spots.get('c').y)
  assert.equal(spots.get('a').x, spots.get('b').x)
  assert.equal(spots.get('b').y - spots.get('a').y, 60 + 100)
  assertNoOverlap(items, spots)
})

test('two targets of one source share a layer, and the source is centred over them', () => {
  const items = [box('a'), box('b'), box('c')]
  const spots = layeredLayout(items, [link('a', 'b'), link('a', 'c')])
  assert.equal(spots.get('b').y, spots.get('c').y)
  assert.ok(spots.get('b').x < spots.get('c').x)
  const middle = (spots.get('b').x + spots.get('c').x + 100) / 2
  assert.equal(spots.get('a').x + 50, middle)
})

test('"right" runs the layers across', () => {
  const items = [box('a'), box('b'), box('c')]
  const spots = layeredLayout(items, [link('a', 'b'), link('a', 'c')], { direction: 'right' })
  assert.ok(spots.get('a').x < spots.get('b').x)
  assert.equal(spots.get('b').x, spots.get('c').x)
  assert.ok(spots.get('b').y < spots.get('c').y)
  assertNoOverlap(items, spots)
})

test('a cycle ends: the link that closes it is read backwards', () => {
  const items = [box('a'), box('b'), box('c')]
  const spots = layeredLayout(items, [link('a', 'b'), link('b', 'c'), link('c', 'a')])
  assert.ok(spots.get('a').y < spots.get('b').y && spots.get('b').y < spots.get('c').y)
  assertNoOverlap(items, spots)
})

test('parts that are not joined go side by side and do not overlap', () => {
  const items = [box('a'), box('b'), box('x'), box('y'), box('lone')]
  const spots = layeredLayout(items, [link('a', 'b'), link('x', 'y')])
  assertNoOverlap(items, spots)
  assert.ok(spots.get('a').x < spots.get('x').x && spots.get('x').x < spots.get('lone').x)
})

test('an element nothing leads to sits just above what it leads to', () => {
  const items = [box('a'), box('b'), box('c'), box('d'), box('s')]
  const spots = layeredLayout(items, [
    link('a', 'b'),
    link('b', 'c'),
    link('c', 'd'),
    link('s', 'd')
  ])
  assert.equal(spots.get('s').y, spots.get('c').y)
})

test('each layer is as thick as its thickest box, and the boxes in it are centred on it', () => {
  const items = [box('a', 100, 40), box('b', 100, 100), box('c', 100, 60), box('d')]
  const spots = layeredLayout(items, [
    link('a', 'b'),
    link('a', 'c'),
    link('b', 'd'),
    link('c', 'd')
  ])
  assert.equal(spots.get('b').y, 40 + 100)
  assert.equal(spots.get('c').y, 40 + 100 + 20)
})

test('the same input gives the same output', () => {
  const items = [box('a'), box('b'), box('c'), box('d'), box('e')]
  const links = [
    link('a', 'b'),
    link('a', 'c'),
    link('b', 'd'),
    link('c', 'd'),
    link('d', 'e'),
    link('e', 'a')
  ]
  assert.deepEqual([...layeredLayout(items, links)], [...layeredLayout(items, links)])
})

test('links to unknown elements, to themselves and repeated ones are ignored', () => {
  const items = [box('a'), box('b')]
  const spots = layeredLayout(items, [
    link('a', 'a'),
    link('a', 'zzz'),
    link('a', 'b'),
    link('a', 'b')
  ])
  assert.ok(spots.get('a').y < spots.get('b').y)
  assert.equal(spots.size, 2)
})

test('a link that crosses a layer does not break the layout', () => {
  const items = [box('a'), box('b'), box('c')]
  const spots = layeredLayout(items, [link('a', 'b'), link('b', 'c'), link('a', 'c')])
  assertNoOverlap(items, spots)
})

test('nothing in, nothing out', () => {
  assert.equal(layeredLayout([], []).size, 0)
})

test('a larger graph of mixed sizes never overlaps', () => {
  let seed = 7
  const next = (n) => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed % n
  }
  const items = Array.from({ length: 40 }, (_, i) => box(`n${i}`, 60 + next(120), 40 + next(80)))
  const links = Array.from({ length: 70 }, () => link(`n${next(40)}`, `n${next(40)}`))
  for (const direction of ['down', 'right']) {
    assertNoOverlap(items, layeredLayout(items, links, { direction }))
  }
})

test('in place: a box no link joins stays where it is and is not in the answer', () => {
  const items = [
    { ...box('a'), x: 500, y: 500 },
    { ...box('b'), x: 900, y: 500 },
    { ...box('title', 900, 40), x: 0, y: -170 }
  ]
  const spots = layeredLayoutInPlace(items, [link('a', 'b')], { direction: 'right' })
  assert.equal(spots.has('title'), false)
  assert.equal(Math.min(spots.get('a').x, spots.get('b').x), 500)
  assert.equal(Math.min(spots.get('a').y, spots.get('b').y), 500)
})

test('in place: the order the boxes stand in is kept across the layers', () => {
  const at = (id, y) => ({ ...box(id), x: 0, y })
  const items = [at('hub', 100), at('z', 300), at('m', 200), at('a', 0)]
  const links = ['z', 'm', 'a'].map((to) => link('hub', to))
  const spots = layeredLayoutInPlace(items, links, { direction: 'right' })
  assert.ok(spots.get('a').y < spots.get('m').y && spots.get('m').y < spots.get('z').y)
})

test('in place: nothing joined, nothing placed', () => {
  assert.equal(layeredLayoutInPlace([{ ...box('a'), x: 0, y: 0 }], []).size, 0)
})

test('the gap between layers fits the labels as the layout check judges them', () => {
  const edge = (label, style) => ({ label, style })
  assert.equal(layerGapForEdges([], 'right'), 100)
  assert.equal(layerGapForEdges([edge('ok')], 'down'), 100)
  const plain = layerGapForEdges([edge('queues and takes jobs')], 'right')
  assert.ok(plain > 150)
  // A label slid towards the target, with a graphic at the start, needs more.
  const slid = layerGapForEdges(
    [edge('queues and takes jobs', { labelPosition: 0.78, startMarker: 'arrowClosed' })],
    'right'
  )
  assert.ok(slid > plain)
  assert.ok(layerGapForEdges([edge('x'.repeat(500))], 'right') <= 400)
})

test('a fan of five boxes or more keeps its first and last beside the box, in its layer', () => {
  const fan = (n) => ['hub', ...Array.from({ length: n }, (_, i) => `t${i}`)]
  const items = (n) => fan(n).map((id) => box(id))
  const links = (n) => Array.from({ length: n }, (_, i) => link('hub', `t${i}`))
  const six = layeredLayout(items(6), links(6), { direction: 'right' })
  assert.ok(six.get('t0').y < six.get('hub').y && six.get('hub').y < six.get('t5').y)
  assert.equal(six.get('t0').x, six.get('hub').x)
  assert.equal(six.get('t5').x, six.get('hub').x)
  for (const id of ['t1', 't2', 't3', 't4']) assert.ok(six.get(id).x > six.get('hub').x + 100)
  // Four are one column, as before; and the option turns it off.
  const four = layeredLayout(items(4), links(4), { direction: 'right' })
  assert.ok(['t0', 't1', 't2', 't3'].every((id) => four.get(id).x > four.get('hub').x))
  const off = layeredLayout(items(6), links(6), { direction: 'right', satellites: false })
  assert.ok(['t0', 't5'].every((id) => off.get(id).x > off.get('hub').x))
  assertNoOverlap(items(6), six)
})

test('the satellites keep the gap asked for between them and the box', () => {
  const items = ['hub', 't0', 't1', 't2', 't3', 't4'].map((id) => box(id))
  const links = ['t0', 't1', 't2', 't3', 't4'].map((to) => link('hub', to))
  const spots = layeredLayout(items, links, { direction: 'right', satelliteGap: 140 })
  assert.equal(spots.get('hub').y - (spots.get('t0').y + 60), 140)
})
