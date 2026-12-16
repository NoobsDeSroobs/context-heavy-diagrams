// Run with `npm test`. delete_file and what an edit says about the notes it leaves behind: no edit
// deletes a file, deleting one is a step of its own with the stale-edit check.
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openFolder, ToolError } from './fileRules.mjs'
import { createTools } from './tools.mjs'
import { loadSpecSources } from './specText.mjs'

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')

let base
let folder
let root
const make = (allowDelete = true) =>
  createTools({ root, allowWrite: true, allowDelete, specSources: loadSpecSources() })
const refusal = (fn, pattern) =>
  assert.throws(fn, (error) => error instanceof ToolError && pattern.test(error.message))
const write = (rel, text) => {
  mkdirSync(join(folder, rel, '..'), { recursive: true })
  writeFileSync(join(folder, rel), text)
}
const fingerprintOf = (rel) => sha(readFileSync(join(folder, rel)))
const diagramJson = (nodes) => JSON.stringify({ version: 1, nodes, edges: [] })
const entity = (id, notes) => ({
  id,
  type: 'entity',
  position: { x: 0, y: 0 },
  data: { label: id, ...(notes ? { notes } : {}) }
})

beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'chd-del-'))
  folder = join(base, 'diagrams')
  mkdirSync(folder)
  root = openFolder(folder)
})
afterEach(() => rmSync(base, { recursive: true, force: true }))

test('delete_file is off unless the person who installed the server switched deleting on', () => {
  write('notes/a.md', 'x')
  refusal(
    () =>
      make(false).delete_file({
        path: 'notes/a.md',
        base_fingerprint: fingerprintOf('notes/a.md')
      }),
    /turned off/
  )
  assert.equal(existsSync(join(folder, 'notes', 'a.md')), true)
})

test('an unused note is deleted with the fingerprint of the version read, and the folder it empties goes', () => {
  write('shop/notes/a.md', 'text')
  const answer = make().delete_file({
    path: 'shop/notes/a.md',
    base_fingerprint: fingerprintOf('shop/notes/a.md')
  })
  assert.deepEqual(answer, { path: 'shop/notes/a.md', deleted: true })
  assert.equal(existsSync(join(folder, 'shop')), false)
  assert.equal(existsSync(folder), true, 'the diagram folder itself stays')
})

test('a folder that still holds something is left alone', () => {
  write('notes/a.md', 'text')
  write('notes/b.md', 'other')
  make().delete_file({ path: 'notes/a.md', base_fingerprint: fingerprintOf('notes/a.md') })
  assert.equal(existsSync(join(folder, 'notes', 'b.md')), true)
})

test('a note that changed since it was read, or has no fingerprint, is not deleted', () => {
  write('notes/a.md', 'v1')
  const was = fingerprintOf('notes/a.md')
  write('notes/a.md', 'v2, edited by a person')
  const tools = make()
  refusal(
    () => tools.delete_file({ path: 'notes/a.md', base_fingerprint: was }),
    /has changed since you read it/
  )
  refusal(() => tools.delete_file({ path: 'notes/a.md' }), /base_fingerprint is required/)
  refusal(
    () => tools.delete_file({ path: 'notes/a.md', base_fingerprint: 'abc' }),
    /base_fingerprint is required/
  )
  assert.equal(readFileSync(join(folder, 'notes', 'a.md'), 'utf-8'), 'v2, edited by a person')
})

test('only notes can be deleted, and only inside the folder', () => {
  write('d.chd', diagramJson([entity('a')]))
  write('logo.svg', '<svg/>')
  write('data.json', '{}')
  writeFileSync(join(base, 'outside.md'), 'not yours')
  const tools = make()
  for (const path of ['d.chd', 'logo.svg', 'data.json']) {
    refusal(
      () => tools.delete_file({ path, base_fingerprint: fingerprintOf(path) }),
      /cannot be written|not a note/
    )
  }
  refusal(
    () => tools.delete_file({ path: '../outside.md', base_fingerprint: 'a'.repeat(64) }),
    /outside the folder/
  )
  refusal(
    () => tools.delete_file({ path: 'missing.md', base_fingerprint: 'a'.repeat(64) }),
    /not found/
  )
  assert.equal(readFileSync(join(base, 'outside.md'), 'utf-8'), 'not yours')
})

test('a note a diagram still points at is not deleted, from any diagram in the folder', () => {
  write('shop/notes/a.md', 'text')
  write('shop.chd', diagramJson([entity('a', 'shop/notes/a.md')]))
  write('other/x.chd', diagramJson([entity('b', '../shop/notes/a.md')]))
  const tools = make()
  const fingerprint = fingerprintOf('shop/notes/a.md')
  refusal(
    () => tools.delete_file({ path: 'shop/notes/a.md', base_fingerprint: fingerprint }),
    /still used by other\/x\.chd, shop\.chd/
  )
  // Only the one in the sub-folder is left pointing at it.
  write('shop.chd', diagramJson([entity('a')]))
  refusal(
    () => tools.delete_file({ path: 'shop/notes/a.md', base_fingerprint: fingerprint }),
    /still used by other\/x\.chd/
  )
  write('other/x.chd', diagramJson([entity('b')]))
  tools.delete_file({ path: 'shop/notes/a.md', base_fingerprint: fingerprint })
  assert.equal(existsSync(join(folder, 'shop')), false)
})

test('a diagram that cannot be read is searched as text, so a broken file never makes a note look unused', () => {
  write('shop/notes/a.md', 'text')
  write('broken.chd', '{ "nodes": [ { "data": { "notes": "shop/notes/a.md" } ')
  refusal(
    () =>
      make().delete_file({
        path: 'shop/notes/a.md',
        base_fingerprint: fingerprintOf('shop/notes/a.md')
      }),
    /still used by broken\.chd/
  )
  assert.equal(existsSync(join(folder, 'shop', 'notes', 'a.md')), true)
})

test('removing an element says which note it left, and deleting it is the next step', () => {
  const tools = make()
  const made = tools.edit_diagram({
    path: 'shop.chd',
    operations: [
      { op: 'add_entity', as: '$api', label: 'API', x: 0, y: 0 },
      { op: 'add_entity', as: '$db', label: 'DB', x: 200, y: 0 },
      { op: 'set_note', id: '$api', text: 'about the api' },
      { op: 'set_note', id: '$db', text: 'about the db' }
    ]
  })
  const [api, db] = made.results.filter((r) => r.element).map((r) => r.element.id)
  const apiNote = made.results.find((r) => r.op === 'set_note' && r.element.id === api).note
  const dbNote = made.results.find((r) => r.op === 'set_note' && r.element.id === db).note

  const removed = tools.edit_diagram({
    path: 'shop.chd',
    base_fingerprint: made.fingerprint,
    operations: [{ op: 'remove', id: api }]
  })
  assert.deepEqual(removed.results[0].leftBehind, [apiNote])
  assert.match(removed.results[0].notices[0], /was left in place.*delete_file/)
  assert.equal(existsSync(join(folder, apiNote)), true, 'an edit never deletes a file')

  // remove_note leaves the file too, and says so; the other element's note is not mentioned.
  const detached = tools.edit_diagram({
    path: 'shop.chd',
    base_fingerprint: removed.fingerprint,
    operations: [{ op: 'remove_note', id: db }]
  })
  assert.deepEqual(detached.results[0].leftBehind, [dbNote])

  // The next step is explicit, and needs the note's own fingerprint.
  for (const note of [apiNote, dbNote]) {
    tools.delete_file({
      path: note,
      base_fingerprint: tools.read_file({ path: note }).fingerprint
    })
    assert.equal(existsSync(join(folder, note)), false)
  }
  assert.equal(existsSync(join(folder, 'shop')), false)
})

test('a note made and then released in the same edit is never written', () => {
  const made = make().edit_diagram({
    path: 'shop.chd',
    operations: [
      { op: 'add_entity', as: '$api', label: 'API', x: 0, y: 0 },
      { op: 'set_note', id: '$api', text: 'about the api' },
      { op: 'remove_note', id: '$api' }
    ]
  })
  assert.equal(made.results[2].leftBehind, undefined)
  assert.equal(existsSync(join(folder, 'shop')), false)
})

test('a note another element still points at is not reported as left behind', () => {
  write('shop/notes/shared.md', 'x')
  write(
    'shop.chd',
    diagramJson([entity('a', 'shop/notes/shared.md'), entity('b', 'shop/notes/shared.md')])
  )
  const tools = make()
  const answer = tools.edit_diagram({
    path: 'shop.chd',
    base_fingerprint: fingerprintOf('shop.chd'),
    operations: [{ op: 'remove', id: 'a' }]
  })
  assert.equal(answer.results[0].leftBehind, undefined)
})
