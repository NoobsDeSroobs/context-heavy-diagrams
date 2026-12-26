import { test } from 'node:test'
import assert from 'node:assert/strict'
import { noteLinkMarkdown, parseNoteLink, rewriteNoteLinks } from './noteLinks.ts'

test('an address with an id is a link to it, /note asks for its note too', () => {
  assert.deepEqual(parseNoteLink('#entity-1'), { id: 'entity-1', note: false })
  assert.deepEqual(parseNoteLink('#entity-1/note'), { id: 'entity-1', note: true })
  assert.deepEqual(parseNoteLink('#my%20box'), { id: 'my box', note: false })
})

test('other addresses, an empty anchor and footnote anchors are not links into the diagram', () => {
  for (const href of [undefined, '', '#', '#/note', 'https://example.com/#a', 'other.md']) {
    assert.equal(parseNoteLink(href), null, String(href))
  }
  assert.equal(parseNoteLink('#user-content-fn-1'), null)
})

test('the copied Markdown keeps to the first line and survives awkward text and ids', () => {
  assert.equal(
    noteLinkMarkdown('Main process\nElectron', 'entity-1', false),
    '[Main process](#entity-1)'
  )
  assert.equal(noteLinkMarkdown('[v2] API', 'entity-1', true), '[\\[v2\\] API](#entity-1/note)')
  assert.equal(noteLinkMarkdown('', 'entity-1', false), '[link](#entity-1)')
  const odd = noteLinkMarkdown('Box', 'my box (1)', false)
  assert.equal(odd, '[Box](#my%20box%20%281%29)')
  assert.deepEqual(parseNoteLink(odd.slice(6, -1)), { id: 'my box (1)', note: false })
})

test('links to copied elements move to the copies, others stay', () => {
  const ids = new Map([
    ['a', 'a2'],
    ['b', 'b2']
  ])
  const text = [
    'See [A](#a) and [B](#b/note), not [C](#c) or [ab](#ab).',
    'A [site](https://example.com/#a) is left alone.',
    '',
    '[ref]: #a'
  ].join('\n')
  assert.equal(
    rewriteNoteLinks(text, ids),
    [
      'See [A](#a2) and [B](#b2/note), not [C](#c) or [ab](#ab).',
      'A [site](https://example.com/#a) is left alone.',
      '',
      '[ref]: #a2'
    ].join('\n')
  )
})
