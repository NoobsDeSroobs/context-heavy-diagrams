// Run with `npm test` (Node's built-in runner).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readlink, rm, writeFile, mkdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { chdLinkPath, isTaken, linkChd } from './chdLink.ts'

// Making a symlink needs a privilege on Windows, and the app only links on Linux.
const skip = process.platform === 'win32'

async function inTempHome(body) {
  const home = await mkdtemp(join(tmpdir(), 'chd-link-'))
  try {
    await body(home)
  } finally {
    await rm(home, { recursive: true, force: true })
  }
}

test('links the launcher from ~/.local/bin, creating the folder', { skip }, async () => {
  await inTempHome(async (home) => {
    const launcher = join(home, 'app', 'chd')
    const message = await linkChd(
      launcher,
      home,
      ['/usr/bin', join(home, '.local', 'bin')].join(delimiter)
    )
    assert.equal(await readlink(chdLinkPath(home)), launcher)
    assert.match(message, /Open a new terminal/)
  })
})

test('says to log in again when the folder is not on the PATH yet', { skip }, async () => {
  await inTempHome(async (home) => {
    assert.match(await linkChd('/opt/app/chd', home, '/usr/bin'), /log out and in again/)
  })
})

test('never replaces what is already there, a link to nowhere included', { skip }, async () => {
  await inTempHome(async (home) => {
    await mkdir(join(home, '.local', 'bin'), { recursive: true })
    await writeFile(chdLinkPath(home), 'mine')
    await assert.rejects(linkChd('/opt/app/chd', home, ''), { code: 'EEXIST' })
    assert.equal(await readFile(chdLinkPath(home), 'utf-8'), 'mine')

    await rm(chdLinkPath(home))
    await linkChd('/nowhere/chd', home, '')
    assert.equal(await isTaken(chdLinkPath(home)), true)
  })
})
