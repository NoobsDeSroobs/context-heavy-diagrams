// Run with `npm test` (Node's built-in runner; TypeScript is type-stripped).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MCP_SERVER_NAME, mcpServerSettings } from './mcpSettings.ts'

const input = {
  command: 'C:\\Apps\\Context-Heavy Diagrams\\context-heavy-diagrams.exe',
  script: 'C:\\Apps\\Context-Heavy Diagrams\\resources\\app.asar.unpacked\\resources\\cli\\chd.mjs',
  folder: 'D:\\diagrams',
  allowWrite: false,
  allowDelete: false
}

test('the settings start the app as Node with chd mcp and the folder', () => {
  const server = JSON.parse(mcpServerSettings(input)).mcpServers[MCP_SERVER_NAME]
  assert.equal(server.command, input.command)
  assert.deepEqual(server.args, [input.script, 'mcp', input.folder])
  assert.deepEqual(server.env, { ELECTRON_RUN_AS_NODE: '1' })
})

test('paths with backslashes and spaces survive the round trip', () => {
  const text = mcpServerSettings(input)
  assert.equal(JSON.parse(text).mcpServers[MCP_SERVER_NAME].command, input.command)
})

const argsOf = (changes) =>
  JSON.parse(mcpServerSettings({ ...input, ...changes })).mcpServers[MCP_SERVER_NAME].args

test('writing and deleting are asked for, never the default', () => {
  assert.deepEqual(argsOf({}), [input.script, 'mcp', input.folder])
  assert.deepEqual(argsOf({ allowWrite: true }).slice(3), ['--allow-write'])
  assert.deepEqual(argsOf({ allowDelete: true }).slice(3), ['--allow-delete'])
  assert.deepEqual(argsOf({ allowWrite: true, allowDelete: true }).slice(3), [
    '--allow-write',
    '--allow-delete'
  ])
})
