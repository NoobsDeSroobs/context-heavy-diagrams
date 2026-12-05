// Run with `npm test`. What each tool says it can change: one table, the protocol's hints, the first
// words of the description, and the extension's manifest all agree.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { createServer } from './createServer.mjs'
import {
  LEVEL_META_KEY,
  LEVEL_WORDS,
  TOOL_LEVELS,
  annotationsFor,
  withLevel
} from './lib/toolLevels.mjs'

const manifest = JSON.parse(readFileSync(new URL('./manifest.json', import.meta.url), 'utf-8'))

async function listTools(allowUpdate) {
  const server = createServer({ root: process.cwd(), allowUpdate, specSources: undefined })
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
  const tools = await listTools(true)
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

test('without --allow-update the server has no tool that can overwrite or delete', async () => {
  const names = (await listTools(false)).filter((t) => TOOL_LEVELS[t.name] === 'delete')
  assert.deepEqual(names, [])
})

test('the manifest lists the same tools, each with its level', () => {
  assert.deepEqual(manifest.tools.map((t) => t.name).sort(), Object.keys(TOOL_LEVELS).sort())
  for (const tool of manifest.tools) {
    assert.ok(tool.description.startsWith(`${LEVEL_WORDS[TOOL_LEVELS[tool.name]]} `), tool.name)
  }
})
