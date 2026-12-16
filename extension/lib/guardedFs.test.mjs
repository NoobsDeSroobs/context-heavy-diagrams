// Run with `npm test`. Every change to the disk goes through guardedFs.mjs, and each function there
// checks the install's switch, so a tool cannot write or delete with its switch off whatever else is
// wrong with it (ADR 0110).
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ToolError, openFolder } from './fileRules.mjs'
import { createGuardedFs } from './guardedFs.mjs'
import { createTools } from './tools.mjs'
import { loadSpecSources } from './specText.mjs'

let dir
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'chd-guard-'))
  writeFileSync(join(dir, 'a.md'), 'old')
  mkdirSync(join(dir, 'sub'))
  writeFileSync(join(dir, 'sub', 'b.md'), 'b')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const snapshot = (folder, base = folder) =>
  Object.fromEntries(
    readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const full = join(folder, entry.name)
      return entry.isDirectory()
        ? [[full.slice(base.length), 'dir'], ...Object.entries(snapshot(full, base))]
        : [[full.slice(base.length), readFileSync(full, 'utf-8')]]
    })
  )

const refused = (fn) =>
  assert.throws(
    fn,
    (error) => error instanceof ToolError && /turned off for this MCP server/.test(error.message)
  )

test('with both switches off, no guarded function changes anything', () => {
  const disk = createGuardedFs({})
  const before = snapshot(dir)
  refused(() => disk.writeFile(join(dir, 'new.md'), 'x'))
  refused(() => disk.writeFile(join(dir, 'a.md'), 'x'))
  refused(() => disk.makeFolder(join(dir, 'made'), { recursive: true }))
  refused(() => disk.replaceWith(join(dir, 'a.md'), join(dir, 'c.md')))
  refused(() => disk.undoWrite(join(dir, 'a.md'), { force: true }))
  refused(() => disk.deleteFile(join(dir, 'a.md')))
  refused(() => disk.deleteEmptyFolder(join(dir, 'sub')))
  assert.deepEqual(snapshot(dir), before)
})

test('the write switch allows writing and undoing a write, never deleting', () => {
  const disk = createGuardedFs({ allowWrite: true })
  disk.writeFile(join(dir, 'new.md'), 'x', { flag: 'wx' })
  disk.undoWrite(join(dir, 'new.md'), { force: true })
  assert.equal(existsSync(join(dir, 'new.md')), false)
  refused(() => disk.deleteFile(join(dir, 'a.md')))
  refused(() => disk.deleteEmptyFolder(join(dir, 'sub')))
  assert.equal(readFileSync(join(dir, 'a.md'), 'utf-8'), 'old')
})

test('the delete switch alone deletes, and does not write', () => {
  const disk = createGuardedFs({ allowDelete: true })
  refused(() => disk.writeFile(join(dir, 'new.md'), 'x'))
  disk.deleteFile(join(dir, 'a.md'))
  assert.equal(existsSync(join(dir, 'a.md')), false)
})

test('only the exact value true switches one on', () => {
  for (const value of ['true', 1, 'yes', undefined, null]) {
    refused(() => createGuardedFs({ allowWrite: value }).writeFile(join(dir, 'n.md'), 'x'))
  }
})

test('tools.mjs changes the disk only through guardedFs', () => {
  const source = readFileSync(new URL('./tools.mjs', import.meta.url), 'utf-8')
  assert.doesNotMatch(
    source,
    /\b(writeFileSync|appendFileSync|renameSync|rmSync|rmdirSync|unlinkSync|mkdirSync|copyFileSync|cpSync|truncateSync|symlinkSync|createWriteStream)\b/,
    'a raw write or delete in tools.mjs skips the install switch: use the functions of guardedFs.mjs'
  )
  assert.doesNotMatch(source, /from 'node:fs\/promises'/)
})

// The two gates are independent, and the last one is the one that counts: whatever a tool does, with
// both switches off the folder comes out byte for byte as it went in.
test('with both switches off, no tool changes the folder, hidden files and folders included', async () => {
  const diagram = JSON.stringify({
    version: 1,
    nodes: [{ id: 'a', type: 'entity', position: { x: 0, y: 0 }, data: { label: 'A' } }],
    edges: []
  })
  writeFileSync(join(dir, 'd.chd'), diagram)
  const tools = createTools({ root: openFolder(dir), specSources: loadSpecSources() })
  const before = snapshot(dir)
  // The real fingerprints, so each call gets as far as the disk and the disk gate is what stops it.
  const sha = (name) =>
    createHash('sha256')
      .update(readFileSync(join(dir, name)))
      .digest('hex')
  const calls = [
    () => tools.create_file({ path: 'n.chd', content: diagram }),
    () => tools.create_file({ path: 'deep/er/n.md', content: 'x' }),
    () => tools.update_file({ path: 'a.md', content: 'new', base_fingerprint: sha('a.md') }),
    () =>
      tools.edit_diagram({
        path: 'd.chd',
        base_fingerprint: sha('d.chd'),
        operations: [{ op: 'add_entity', x: 0, y: 0 }]
      }),
    () => tools.edit_diagram({ path: 'made.chd', operations: [{ op: 'add_entity', x: 0, y: 0 }] }),
    () => tools.export_diagram({ path: 'd.chd', save: true }),
    () => tools.delete_file({ path: 'sub/b.md', base_fingerprint: sha('sub/b.md') })
  ]
  for (const call of calls) {
    await assert.rejects(
      async () => call(),
      (error) => error instanceof ToolError && /turned off for this MCP server/.test(error.message)
    )
  }
  assert.deepEqual(snapshot(dir), before)
})
