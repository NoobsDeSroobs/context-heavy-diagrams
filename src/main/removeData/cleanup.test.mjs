// Run with `npm test` (Node's built-in runner).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isOwnDataFolder, ownChdLink, remover } from './cleanup.ts'

// Making a symlink needs a privilege on Windows, and the app only links on Linux.
const skip = process.platform === 'win32'

async function inTempFolder(body) {
  const folder = await mkdtemp(join(tmpdir(), 'chd-remove-'))
  try {
    await body(folder)
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

test('only the folder the app makes itself counts as its own', () => {
  const appData = join(tmpdir(), 'appData')
  assert.equal(isOwnDataFolder(join(appData, 'app'), appData, 'app'), true)
  assert.equal(isOwnDataFolder(appData, appData, 'app'), false)
  assert.equal(isOwnDataFolder(join(tmpdir(), 'mine'), appData, 'app'), false)
  assert.equal(isOwnDataFolder(appData, appData, ''), false)
})

test('the chd link is the app own only when it leads to its launcher', { skip }, async () => {
  await inTempFolder(async (folder) => {
    const link = join(folder, 'chd')
    assert.equal(await ownChdLink(link, '/opt/app/chd'), null)
    await symlink('/opt/app/chd', link)
    assert.equal(await ownChdLink(link, '/opt/app/chd'), link)
    assert.equal(await ownChdLink(link, '/opt/other/chd'), null)
    assert.equal(await ownChdLink(link, undefined), null)
    await rm(link)
    await writeFile(link, 'mine')
    assert.equal(await ownChdLink(link, '/opt/app/chd'), null)
  })
})

test('the remover waits for the app to end, then removes the folder', async () => {
  await inTempFolder(async (folder) => {
    const data = join(folder, 'the data')
    await mkdir(join(data, 'icon-packs'), { recursive: true })
    await writeFile(join(data, 'settings.json'), '{}')
    // Only the link of a junction (a symlink elsewhere) goes, never what it leads to.
    const outside = join(folder, 'outside')
    await mkdir(outside)
    await writeFile(join(outside, 'keep.txt'), 'mine')
    await symlink(outside, join(data, 'metamodels'), 'junction')
    // Stands in for the app: the remover must leave the folder alone while it runs.
    const app = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'])
    const { command, args, env } = remover(
      process.platform,
      process.execPath,
      process.env,
      app.pid,
      data
    )
    const helper = spawn(command, args, { env, stdio: 'ignore' })
    const helperEnded = once(helper, 'exit')
    await new Promise((done) => setTimeout(done, 1500))
    assert.equal(existsSync(data), true)
    const appEnded = once(app, 'exit')
    app.kill()
    await appEnded
    await helperEnded
    assert.equal(existsSync(data), false)
    assert.equal(existsSync(join(outside, 'keep.txt')), true)
  })
})
