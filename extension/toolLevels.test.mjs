// Run with `npm test`. What each tool says it can change: one table, the protocol's hints, the first
// words of the description, and the extension's manifest all agree.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { MCP_SWITCHES, switchesFromEnv } from '../src/shared/ai/mcpSwitches.ts'
import { createServer } from './createServer.mjs'
import {
  LEVEL_META_KEY,
  LEVEL_WORDS,
  TOOL_LEVELS,
  annotationsFor,
  withLevel
} from './lib/toolLevels.mjs'

const manifest = JSON.parse(readFileSync(new URL('./manifest.json', import.meta.url), 'utf-8'))

async function listTools(switches) {
  const server = createServer({ root: process.cwd(), ...switches, specSources: undefined })
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  const client = new Client({ name: 'test-client', version: '1.0.0' })
  await Promise.all([server.connect(serverSide), client.connect(clientSide)])
  try {
    return (await client.listTools()).tools
  } finally {
    await client.close()
  }
}

test('every registered tool says its level in its hints, its description and its _meta', async () => {
  const tools = await listTools({ allowWrite: true, allowDelete: true })
  assert.deepEqual(tools.map((t) => t.name).sort(), Object.keys(TOOL_LEVELS).sort())
  for (const tool of tools) {
    const level = TOOL_LEVELS[tool.name]
    assert.deepEqual(tool.annotations, annotationsFor(level), tool.name)
    assert.ok(tool.description.startsWith(`${LEVEL_WORDS[level]} `), tool.name)
    assert.equal(tool._meta?.[LEVEL_META_KEY], level, tool.name)
  }
})

test('the protocol hints follow from the level', () => {
  assert.deepEqual(annotationsFor('read'), { readOnlyHint: true, openWorldHint: false })
  assert.deepEqual(annotationsFor('write'), {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false
  })
  assert.deepEqual(annotationsFor('delete'), {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false
  })
})

test('a tool with no level cannot be registered', () => {
  assert.throws(() => withLevel('new_tool', { description: 'x' }), /no level/)
})

// The levels say what a tool can do at most. The install's two switches are another thing: every tool
// is offered whatever they say, and a tool that needs one checks it inside itself (tools.test.mjs).
test('every tool is offered with both switches off, so a client that decides by level sees them all', async () => {
  const off = await listTools({})
  assert.deepEqual(off.map((t) => t.name).sort(), Object.keys(TOOL_LEVELS).sort())
  const on = await listTools({ allowWrite: true, allowDelete: true })
  assert.deepEqual(on.map((t) => t.name).sort(), off.map((t) => t.name).sort())
})

test('replacing a file is a write, and only deleting a file is the delete level', () => {
  assert.equal(TOOL_LEVELS.update_file, 'write')
  assert.equal(TOOL_LEVELS.export_diagram, 'write')
  assert.deepEqual(
    Object.keys(TOOL_LEVELS).filter((name) => TOOL_LEVELS[name] === 'delete'),
    ['delete_file']
  )
})

test('what is switched off is named in the instructions, with the setting that brings it back', async () => {
  const instructions = async (switches) => {
    const server = createServer({ root: process.cwd(), ...switches, specSources: undefined })
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
    const client = new Client({ name: 'test-client', version: '1.0.0' })
    await Promise.all([server.connect(serverSide), client.connect(clientSide)])
    try {
      return client.getInstructions()
    } finally {
      await client.close()
    }
  }
  const off = await instructions({})
  assert.ok(off.includes('Enable write and update operations') && off.includes('create_file'))
  assert.ok(off.includes('Enable delete operations') && off.includes('delete_file'))
  const onlyWrite = await instructions({ allowWrite: true })
  assert.ok(!onlyWrite.includes('Enable write and update operations'))
  assert.ok(onlyWrite.includes('Enable delete operations'))
  const all = await instructions({ allowWrite: true, allowDelete: true })
  assert.ok(!all.includes('is OFF'))
})

test('the switches are read from the environment, and only the word true switches one on', () => {
  assert.deepEqual(switchesFromEnv({}), { allowWrite: false, allowDelete: false })
  assert.deepEqual(switchesFromEnv({ CHD_ALLOW_WRITE: 'true' }), {
    allowWrite: true,
    allowDelete: false
  })
  assert.deepEqual(switchesFromEnv({ CHD_ALLOW_DELETE: 'true', CHD_ALLOW_WRITE: 'false' }), {
    allowWrite: false,
    allowDelete: true
  })
  assert.deepEqual(switchesFromEnv({ CHD_ALLOW_WRITE: '1', CHD_ALLOW_DELETE: '' }), {
    allowWrite: false,
    allowDelete: false
  })
})

test('the manifest has one setting per switch, in the same words, off by default, passed on as its variable', () => {
  for (const info of Object.values(MCP_SWITCHES)) {
    const setting = manifest.user_config[info.userConfig]
    assert.equal(setting.type, 'boolean', info.userConfig)
    assert.equal(setting.default, false, info.userConfig)
    assert.equal(setting.title, info.title)
    assert.equal(setting.description, info.description)
    assert.equal(manifest.server.mcp_config.env[info.env], '${user_config.' + info.userConfig + '}')
  }
  assert.ok(!('allow_update' in manifest.user_config))
})

test('the command line names the same flags as the switches', () => {
  const chd = readFileSync(new URL('../resources/cli/chd.mjs', import.meta.url), 'utf-8')
  for (const info of Object.values(MCP_SWITCHES)) {
    assert.ok(chd.includes(`'${info.flag}'`), info.flag)
    assert.ok(chd.includes(info.env), info.env)
  }
})

test('the manifest lists the same tools, each with its level', () => {
  assert.deepEqual(manifest.tools.map((t) => t.name).sort(), Object.keys(TOOL_LEVELS).sort())
  for (const tool of manifest.tools) {
    assert.ok(tool.description.startsWith(`${LEVEL_WORDS[TOOL_LEVELS[tool.name]]} `), tool.name)
  }
})
