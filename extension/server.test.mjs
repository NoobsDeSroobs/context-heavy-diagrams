// Run with `npm test`. Starts the real extension server and talks to it over
// stdio with the MCP SDK's own client, exactly as Claude Desktop does (ADR 0110) —
// once from source and once from the esbuild bundle that ships.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { bundleServer } from '../scripts/build-extension.mjs'

const VALID = JSON.stringify({ version: 1, nodes: [{ id: 'a' }], edges: [] })
// A diagram with what is needed to draw it (VALID has a node with no position or data).
const DRAWABLE = JSON.stringify({
  version: 1,
  nodes: [{ id: 'a', type: 'entity', position: { x: 0, y: 0 }, data: { label: 'A' } }],
  edges: []
})
const sourceEntry = fileURLToPath(new URL('./server.mjs', import.meta.url))

// `switches` is { write, delete }: the two settings of whoever installed the server.
async function withServer(entry, switches, folder, run) {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [entry, folder],
    env: {
      ...process.env,
      CHD_ALLOW_WRITE: String(switches.write === true),
      CHD_ALLOW_DELETE: String(switches.delete === true)
    },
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

const textOf = (result) => result.content[0].text

async function exercise(entry) {
  const folder = mkdtempSync(join(tmpdir(), 'chd-ext-srv-'))
  try {
    writeFileSync(join(folder, 'a.chd'), VALID)
    writeFileSync(join(folder, 'd.chd'), DRAWABLE)

    // Both switches off, as installed: every tool is offered, and the ones that write refuse.
    await withServer(entry, {}, folder, async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name).sort()
      assert.deepEqual(names, [
        'check_diagram',
        'create_file',
        'delete_file',
        'diff_diagrams',
        'edit_diagram',
        'export_diagram',
        'get_format_spec',
        'inspect_diagram',
        'list_files',
        'read_file',
        'room_for_label',
        'save_diff_page',
        'search_files',
        'update_file',
        'validate_diagram',
        'validate_metamodel'
      ])
      const refused = await client.callTool({
        name: 'create_file',
        arguments: { path: 'no.chd', content: VALID }
      })
      assert.equal(refused.isError, true)
      assert.match(textOf(refused), /Enable write and update operations\?/)
      assert.equal(existsSync(join(folder, 'no.chd')), false)
      // Drawing is a read as far as the switch goes; only saving it is a write.
      const drawn = await client.callTool({ name: 'export_diagram', arguments: { path: 'd.chd' } })
      assert.match(textOf(drawn), /^<svg /)
      const saved = await client.callTool({
        name: 'export_diagram',
        arguments: { path: 'd.chd', save: true }
      })
      assert.equal(saved.isError, true)
      assert.match(
        client.getInstructions(),
        /Enable write and update operations is OFF.*create_file/
      )
    })

    await withServer(entry, { write: true }, folder, async (client) => {
      // The drawing goes out as text (SVG) or as an image the client can show (PNG), and writes nothing.
      const svg = await client.callTool({ name: 'export_diagram', arguments: { path: 'd.chd' } })
      assert.match(textOf(svg), /^<svg /)
      const drawn = await client.callTool({
        name: 'export_diagram',
        arguments: { path: 'd.chd', format: 'png' }
      })
      const image = drawn.content.find((part) => part.type === 'image')
      assert.equal(image.mimeType, 'image/png')
      assert.equal(Buffer.from(image.data, 'base64').subarray(1, 4).toString('latin1'), 'PNG')
      assert.equal(existsSync(join(folder, 'd.png')), false)
      const read = JSON.parse(
        textOf(await client.callTool({ name: 'read_file', arguments: { path: 'a.chd' } }))
      )
      assert.equal(read.content, VALID)
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d])
      writeFileSync(join(folder, 'shot.png'), png)
      const picture = await client.callTool({ name: 'read_file', arguments: { path: 'shot.png' } })
      assert.equal(JSON.parse(textOf(picture)).mimeType, 'image/png')
      assert.equal(picture.content[1].type, 'image')
      assert.equal(picture.content[1].data, png.toString('base64'))
      writeFileSync(join(folder, 'doc.pdf'), Buffer.from('%PDF-1.4\n\0\0'))
      const pdf = await client.callTool({ name: 'read_file', arguments: { path: 'doc.pdf' } })
      assert.equal(pdf.content[1].type, 'resource')
      assert.equal(pdf.content[1].resource.mimeType, 'application/pdf')
      assert.equal(pdf.content[1].resource.uri, 'file:///doc.pdf')
      const spec = await client.callTool({ name: 'get_format_spec', arguments: {} })
      assert.match(textOf(spec), /# \.chd diagram format/)
      const refused = await client.callTool({
        name: 'read_file',
        arguments: { path: '../x.md' }
      })
      assert.equal(refused.isError, true)
      const created = await client.callTool({
        name: 'create_file',
        arguments: { path: 'new.chd', content: VALID }
      })
      assert.equal(created.isError ?? false, false)
      assert.equal(readFileSync(join(folder, 'new.chd'), 'utf-8'), VALID)
    })

    await withServer(entry, { write: true, delete: true }, folder, async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name)
      assert.ok(names.includes('update_file'))
      const stale = await client.callTool({
        name: 'update_file',
        arguments: { path: 'a.chd', content: VALID, base_fingerprint: '0'.repeat(64) }
      })
      assert.equal(stale.isError, true)
      assert.match(textOf(stale), /changed since you read it/)
    })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

test('the server works over stdio from source: tools, switch gating, refusals', async () => {
  await exercise(sourceEntry)
})

test('the bundled server (what ships) behaves the same, with its spec text inlined', async () => {
  const outDir = mkdtempSync(join(tmpdir(), 'chd-ext-bundle-'))
  try {
    const bundle = join(outDir, 'index.mjs')
    await bundleServer(bundle, '9.9.9')
    await exercise(bundle)
  } finally {
    rmSync(outDir, { recursive: true, force: true })
  }
})

test('the server tells the assistant which build it is, so two installed builds can be told apart', async () => {
  const outDir = mkdtempSync(join(tmpdir(), 'chd-ext-version-'))
  const folder = mkdtempSync(join(tmpdir(), 'chd-ext-version-folder-'))
  try {
    const bundle = join(outDir, 'index.mjs')
    await bundleServer(bundle, '9.9.9+abc1234.dirty')
    await withServer(bundle, {}, folder, async (client) => {
      assert.match(client.getInstructions(), /version 9\.9\.9\+abc1234\.dirty of the Context-Heavy/)
    })
  } finally {
    rmSync(outDir, { recursive: true, force: true })
    rmSync(folder, { recursive: true, force: true })
  }
})

test('with CHD_LOG=debug the server says what each call was on standard error, and the protocol is unharmed', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'chd-ext-verbose-'))
  try {
    writeFileSync(join(folder, 'a.chd'), VALID)
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [sourceEntry, folder],
      env: { ...process.env, CHD_LOG: 'debug' },
      stderr: 'pipe'
    })
    let said = ''
    transport.stderr.on('data', (chunk) => (said += chunk))
    const client = new Client({ name: 'test-client', version: '1.0.0' })
    await client.connect(transport)
    try {
      const read = await client.callTool({ name: 'read_file', arguments: { path: 'a.chd' } })
      assert.equal(JSON.parse(textOf(read)).content, VALID)
      const refused = await client.callTool({ name: 'read_file', arguments: { path: '../x.md' } })
      assert.equal(refused.isError, true)
    } finally {
      await client.close()
    }
    assert.match(said, /^chd: \[debug\] tool read_file\(path\)$/m)
    assert.match(said, /^chd: \[debug\] tool read_file ok in \d+ ms$/m)
    assert.match(said, /^chd: \[debug\] tool read_file refused: /m)
    // The value of an argument is the person's file name or text: only the names are said.
    assert.doesNotMatch(said, /a\.chd/)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('starting without a folder, or with a missing one, fails cleanly', async () => {
  const { spawnSync } = await import('node:child_process')
  const r = spawnSync(process.execPath, [sourceEntry], { encoding: 'utf-8' })
  assert.equal(r.status, 1)
  assert.match(r.stderr, /no diagram folder/)
  const r2 = spawnSync(process.execPath, [sourceEntry, join(tmpdir(), 'chd-does-not-exist-x')], {
    encoding: 'utf-8'
  })
  assert.equal(r2.status, 1)
  assert.match(r2.stderr, /does not exist/)
})
