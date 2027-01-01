// Run with `npm test`.
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  chmod,
  link,
  lstat,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  symlink,
  utimes,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeWhole, writeWholeSync } from './writeWhole.ts'

let dir
let file
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'chd-write-'))
  file = join(dir, 'd.chd')
})
afterEach(async () => {
  await chmod(file, 0o666).catch(() => {})
  await rm(dir, { recursive: true, force: true })
})

const read = () => readFile(file, 'utf-8')
const both = [
  ['writeWhole', writeWhole],
  ['writeWholeSync', async (path, content) => writeWholeSync(path, content)]
]

for (const [name, write] of both) {
  test(`${name} creates a file, replaces it and leaves nothing beside it`, async () => {
    await write(file, 'first')
    await write(file, 'second')
    assert.equal(await read(), 'second')
    assert.deepEqual(await readdir(dir), ['d.chd'])
  })

  // A second name for the same content still holding the old text shows the file was replaced,
  // not written over, which is what keeps a cut-off write from damaging it.
  test(`${name} puts a new file in place of the old one`, async () => {
    await writeFile(file, 'old')
    await link(file, join(dir, 'kept'))
    await write(file, 'new')
    assert.equal(await read(), 'new')
    assert.equal(await readFile(join(dir, 'kept'), 'utf-8'), 'old')
  })

  test(`${name} refuses a write-protected file and leaves it as it was`, async (t) => {
    if (process.getuid?.() === 0) return t.skip('root may write anything')
    await writeFile(file, 'old')
    await chmod(file, 0o444)
    await assert.rejects(write(file, 'new'))
    assert.equal(await read(), 'old')
    assert.deepEqual(await readdir(dir), ['d.chd'])
  })

  test(`${name} writes through a symbolic link, which stays`, async (t) => {
    const target = join(dir, 'real.chd')
    await writeFile(target, 'old')
    try {
      await symlink(target, file)
    } catch {
      return t.skip('this machine does not let the test make a symbolic link')
    }
    await write(file, 'new')
    assert.equal((await lstat(file)).isSymbolicLink(), true)
    assert.equal(await readFile(target, 'utf-8'), 'new')
  })

  test(`${name} keeps the permissions of the file`, async (t) => {
    if (process.platform === 'win32') return t.skip('Windows has no such permissions')
    await writeFile(file, 'old')
    await chmod(file, 0o660)
    await write(file, 'new')
    assert.equal((await stat(file)).mode & 0o777, 0o660)
  })
}

test('a draft left by a cut-off write is removed later, a fresh one is not', async () => {
  const old = '.chd-write-00000000-0000-0000-0000-000000000000'
  const fresh = '.chd-write-11111111-1111-1111-1111-111111111111'
  await writeFile(join(dir, old), 'half')
  await writeFile(join(dir, fresh), 'half')
  await writeFile(join(dir, '.chd-write-notes.txt'), 'mine')
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
  await utimes(join(dir, old), yesterday, yesterday)
  await utimes(join(dir, '.chd-write-notes.txt'), yesterday, yesterday)
  await writeWhole(file, 'new')
  assert.deepEqual((await readdir(dir)).sort(), [fresh, '.chd-write-notes.txt', 'd.chd'])
})

test('a write that fails leaves the old content and nothing beside it', async () => {
  await writeFile(file, 'old')
  await assert.rejects(writeWhole(file, 42))
  assert.equal(await read(), 'old')
  assert.deepEqual(await readdir(dir), ['d.chd'])
})

test('writes of one file at once are made in order', async () => {
  await Promise.all([writeWhole(file, 'x'.repeat(100_000)), writeWhole(file, 'short')])
  assert.equal(await read(), 'short')
})
