// Run with `npm test`. `chd mcp` runs the extension's server for any MCP client (ADR 0110, ADR 0138):
// start it the way a client does, over stdio with the MCP SDK's own client, and see that the folder
// and the two switches are the ones given on the command line.
import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { SERVER_FILE, bundleServer } from '../../scripts/build-extension.mjs'

const cli = join(import.meta.dirname, '..', '..', 'resources', 'cli', 'chd.mjs')
const VALID = JSON.stringify({ version: 1, nodes: [{ id: 'a' }], edges: [] })

before(async () => {
  await bundleServer(SERVER_FILE)
})

async function withServer(args, run) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [cli, 'mcp', ...args],
    stderr: 'pipe'
  })
  const client = new Client({ name: 'test-client', version: '1.0.0' })
  await client.connect(transport)
  try {
    await run(client)
  } finally {
    await client.close()
  }
}

// Every tool is offered whatever the flags say; the call is what the switches decide.
const callCreate = (client, name) =>
  client.callTool({ name: 'create_file', arguments: { path: name, content: VALID } })
const callDelete = (client, path) =>
  client.callTool({ name: 'delete_file', arguments: { path, base_fingerprint: '0'.repeat(64) } })

test('chd mcp serves the folder it is given, read only unless told otherwise', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'chd-mcp-'))
  try {
    writeFileSync(join(folder, 'a.chd'), VALID)
    await withServer([folder], async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name)
      assert.ok(names.includes('read_file'))
      assert.ok(names.includes('create_file') && names.includes('delete_file'))
      const refused = await callCreate(client, 'new.chd')
      assert.equal(refused.isError, true)
      assert.match(refused.content[0].text, /Enable write and update operations/)
      assert.equal(existsSync(join(folder, 'new.chd')), false)
      const read = await client.callTool({ name: 'read_file', arguments: { path: 'a.chd' } })
      assert.equal(JSON.parse(read.content[0].text).content, VALID)
    })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('each flag switches on its own operations and no others', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'chd-mcp-'))
  writeFileSync(join(folder, 'n.md'), 'x')
  // What a call answers: can it create a file, can it get as far as the delete check.
  const outcome = async (...flags) => {
    let result
    await withServer([folder, ...flags], async (client) => {
      const created = await callCreate(client, `c${flags.length}${flags.join('').length}.md`)
      const deleted = await callDelete(client, 'n.md')
      result = {
        canWrite: !created.isError,
        canDelete: !/Enable delete operations/.test(deleted.content[0].text)
      }
    })
    return result
  }
  try {
    assert.deepEqual(await outcome(), { canWrite: false, canDelete: false })
    assert.deepEqual(await outcome('--allow-write'), { canWrite: true, canDelete: false })
    assert.deepEqual(await outcome('--allow-delete'), { canWrite: false, canDelete: true })
    assert.deepEqual(await outcome('--allow-write', '--allow-delete'), {
      canWrite: true,
      canDelete: true
    })
    // The old name of both together still starts, and means both.
    assert.deepEqual(await outcome('--allow-update'), { canWrite: true, canDelete: true })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('the folder may come after the option', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'chd-mcp-'))
  try {
    await withServer(['--allow-write', folder], async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name)
      assert.ok(names.includes('create_file'))
      assert.equal((await callCreate(client, 'after.md')).isError ?? false, false)
    })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('chd mcp without a folder is a usage error, and a missing folder is refused', () => {
  const none = spawnSync(process.execPath, [cli, 'mcp'], { encoding: 'utf-8' })
  assert.equal(none.status, 2)
  assert.match(none.stderr, /Usage: chd mcp/)
  const missing = spawnSync(
    process.execPath,
    [cli, 'mcp', join(tmpdir(), 'chd-no-such-folder-x')],
    {
      encoding: 'utf-8'
    }
  )
  assert.equal(missing.status, 1)
  assert.match(missing.stderr, /does not exist/)
})
