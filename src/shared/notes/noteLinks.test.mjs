import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bundleNoteLinks, NOTE_LINKS_BUNDLE } from '../../../scripts/build-cli.mjs'
import { noteLinkMarkdown, noteLinksIn, parseNoteLink, rewriteNoteLinks } from './noteLinks.ts'

test('the links of a note are found, those shown as code are not', () => {
  const note = [
    'See [A](#a) and [B](#b/note), and `[not](#code)` or ``a ` [no](#code2)``.',
    '',
    '```markdown',
    '[fenced](#c)',
    '```',
    '',
    '[ref]: #d',
    '',
    '~~~',
    '[left open](#e)'
  ].join('\r\n')
  assert.deepEqual(noteLinksIn(note), [
    { id: 'a', note: false },
    { id: 'b', note: true },
    { id: 'd', note: false }
  ])
})

// The skill's script imports a generated copy of this file; it must be the current one.
test('the committed note_links.mjs is what the build makes of noteLinks.ts', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'chd-bundle-'))
  try {
    const fresh = join(dir, 'note_links.mjs')
    await bundleNoteLinks(fresh)
    const normalise = async (file) => (await readFile(file, 'utf-8')).replaceAll('\r\n', '\n')
    assert.equal(
      await normalise(NOTE_LINKS_BUNDLE),
      await normalise(fresh),
      'run `npm run build:cli` and commit scripts/note_links.mjs'
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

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
