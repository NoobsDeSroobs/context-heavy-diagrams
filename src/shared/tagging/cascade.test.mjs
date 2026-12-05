// Run with `npm test` (Node's built-in runner; TypeScript is type-stripped).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pullFromChildren, pushRequests, pushToDiagram } from './cascade.ts'

const tag = (over) => ({ key: 'tier', lock: 'lockedEditable', ...over })
const entry = (value, lock = 'lockedEditable') => ({ value, lock })
const node = (id, metadata, over = {}) => ({
  id,
  position: { x: 0, y: 0 },
  data: { label: id },
  ...(metadata ? { metadata } : {}),
  ...over
})
const diagram = (over) => ({ version: 1, nodes: [], edges: [], ...over })

test('pushRequests skips a tag the node holds None for, and unions nodes that share a link', () => {
  const tags = [tag({ key: 'gdpr' }), tag({ key: 'nis2' })]
  const out = pushRequests(tags, [
    { linkedDiagram: 'a.chd', metadata: { gdpr: entry('pii'), nis2: entry(null) } },
    { linkedDiagram: 'b.chd', metadata: { gdpr: entry(null), nis2: entry(null) } },
    { linkedDiagram: 'a.chd', metadata: { gdpr: entry(null), nis2: entry('in') } },
    { linkedDiagram: 'c.chd' }
  ])
  assert.deepEqual(
    out.map((r) => [r.path, r.tags.map((t) => t.key)]),
    [
      ['a.chd', ['gdpr', 'nis2']],
      ['b.chd', []],
      ['c.chd', []]
    ]
  )
})

test('push creates a missing tag, seeds the elements, and keeps the diagram own tags', () => {
  const child = diagram({
    requiredTags: [tag({ key: 'team' })],
    nodes: [node('a', { team: entry('x') }), node('t', undefined, { type: 'text' })],
    edges: [{ id: 'e', source: 'a', target: 'a' }]
  })
  const { diagram: next, change } = pushToDiagram(child, [
    tag({ allowedValues: ['low', 'high'], defaultValue: 'low' })
  ])
  assert.deepEqual(change.created, ['tier'])
  assert.deepEqual(
    next.requiredTags.map((t) => t.key),
    ['team', 'tier']
  )
  assert.deepEqual(next.nodes[0].metadata.tier, entry('low'))
  assert.deepEqual(next.edges[0].metadata.tier, entry('low'))
  assert.equal(next.nodes[1].metadata, undefined, 'a text element carries no tags')
  assert.equal(change.changed, true)
})

test('push replaces the definition and resets only the values no longer allowed', () => {
  const child = diagram({
    requiredTags: [tag({ allowedValues: ['a', 'b', 'c'], defaultValue: 'c' })],
    nodes: [
      node('keep', { tier: entry('a') }),
      node('gone', { tier: entry('c') }),
      node('none', { tier: entry(null) })
    ]
  })
  const { diagram: next, change } = pushToDiagram(child, [
    tag({ allowedValues: ['a', 'b'], defaultValue: 'b' })
  ])
  assert.deepEqual(change.updated, ['tier'])
  assert.equal(change.reset, 1)
  assert.deepEqual(next.requiredTags[0], tag({ allowedValues: ['a', 'b'], defaultValue: 'b' }))
  assert.equal(next.nodes[0].metadata.tier.value, 'a')
  assert.equal(next.nodes[1].metadata.tier.value, 'b')
  assert.equal(next.nodes[2].metadata.tier.value, null)
})

test('push takes the lock and the default of the parent', () => {
  const child = diagram({
    requiredTags: [tag({ defaultValue: 'x' })],
    nodes: [node('a', { tier: entry('x') })]
  })
  const { diagram: next } = pushToDiagram(child, [
    tag({ lock: 'lockedStatic', defaultValue: 'fixed' })
  ])
  assert.deepEqual(next.requiredTags[0], tag({ lock: 'lockedStatic', defaultValue: 'fixed' }))
  assert.deepEqual(next.nodes[0].metadata.tier, entry('fixed', 'lockedStatic'))
})

test('push moves a free tag that held the key aside rather than losing it', () => {
  const child = diagram({ nodes: [node('a', { tier: { value: 'mine' } })] })
  const { diagram: next, change } = pushToDiagram(child, [tag()])
  assert.equal(change.moved, 1)
  assert.deepEqual(next.nodes[0].metadata['tier (demoted)'], { value: 'mine' })
  assert.deepEqual(next.nodes[0].metadata.tier, entry(null))
})

test('push is stable: the same push again changes nothing', () => {
  const child = diagram({ nodes: [node('a')] })
  const once = pushToDiagram(child, [tag({ allowedValues: ['a'] })])
  const twice = pushToDiagram(once.diagram, [tag({ allowedValues: ['a'] })])
  assert.equal(twice.change.changed, false)
  assert.equal(twice.diagram, once.diagram)
})

test('pull creates a missing tag with None as default and the first lock', () => {
  const { tags, change } = pullFromChildren(
    [tag({ key: 'own' })],
    [
      [tag({ lock: 'lockedStatic', allowedValues: ['a'], defaultValue: 'a' })],
      [tag({ lock: 'lockedEditable', allowedValues: ['b'] })]
    ]
  )
  assert.deepEqual(change.added, ['tier'])
  assert.deepEqual(tags[1], {
    key: 'tier',
    lock: 'lockedStatic',
    allowedValues: ['a', 'b']
  })
})

test('pull widens the allowed values and leaves the default and lock of the parent', () => {
  const parent = [tag({ allowedValues: ['a', 'b'], defaultValue: 'a', lock: 'lockedEditable' })]
  const { tags, change } = pullFromChildren(parent, [
    [tag({ allowedValues: ['b', 'c'], defaultValue: 'c', lock: 'lockedStatic' })],
    [tag({ allowedValues: ['d', 'c'] })]
  ])
  assert.deepEqual(tags[0], tag({ allowedValues: ['a', 'b', 'c', 'd'], defaultValue: 'a' }))
  assert.deepEqual(change.extended, [{ key: 'tier', values: ['c', 'd'] }])
  assert.deepEqual(parent[0].allowedValues, ['a', 'b'], 'the input is not changed')
})

test('pull never narrows, and a parent without a list stays without one', () => {
  const free = pullFromChildren([tag()], [[tag({ allowedValues: ['a'] })]])
  assert.equal(free.tags[0].allowedValues, undefined)
  const narrow = pullFromChildren([tag({ allowedValues: ['a', 'b'] })], [[tag()]])
  assert.deepEqual(narrow.tags[0].allowedValues, ['a', 'b'])
  assert.deepEqual(narrow.change, { added: [], extended: [] })
})

test('pull of a new tag does not depend on the order of the diagrams', () => {
  const free = [tag()]
  const listed = [tag({ allowedValues: ['a'] })]
  assert.deepEqual(pullFromChildren([], [free, listed]).tags[0].allowedValues, ['a'])
  assert.deepEqual(pullFromChildren([], [listed, free]).tags[0].allowedValues, ['a'])
  assert.equal(pullFromChildren([], [free, free]).tags[0].allowedValues, undefined)
})

test('pull then push leaves every linked diagram with the same definition', () => {
  const a = [tag({ allowedValues: ['x'] })]
  const b = [tag({ allowedValues: ['y'] })]
  const { tags } = pullFromChildren([], [a, b])
  const intoA = pushToDiagram(
    diagram({ requiredTags: a, nodes: [node('n', { tier: entry('x') })] }),
    tags
  )
  assert.deepEqual(intoA.diagram.requiredTags[0].allowedValues, ['x', 'y'])
  assert.equal(intoA.change.reset, 0)
})
