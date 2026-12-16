// Run with `npm test`. export_diagram (ADR 0124, 0138): the diagram drawn as an image or a file,
// returned by default and written only with save, replacing only an export of its own (ADR 0109).
import { test, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { hasExportMark } from '../../src/shared/export/exportMark.ts'
import { openFolder, ToolError } from './fileRules.mjs'
import { createTools } from './tools.mjs'
import { loadSpecSources } from './specText.mjs'

let base
let folder
let tools
const refusal = (promise, pattern) =>
  assert.rejects(promise, (error) => error instanceof ToolError && pattern.test(error.message))
const write = (rel, text) => {
  mkdirSync(join(folder, rel, '..'), { recursive: true })
  writeFileSync(join(folder, rel), text)
}
const diagram = JSON.stringify({
  version: 1,
  nodes: [
    { id: 'a', type: 'entity', position: { x: 0, y: 0 }, data: { label: 'Orders' } },
    { id: 'b', type: 'entity', position: { x: 300, y: 0 }, data: { label: 'Billing' } }
  ],
  edges: [{ id: 'e', source: 'a', target: 'b', type: 'labeled', data: { label: 'pays' } }]
})

beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'chd-export-'))
  folder = join(base, 'diagrams')
  mkdirSync(folder)
  tools = createTools({
    root: openFolder(folder),
    allowUpdate: false,
    specSources: loadSpecSources()
  })
  write('sales/orders.chd', diagram)
})
afterEach(() => {
  rmSync(base, { recursive: true, force: true })
})

test('by default it writes nothing and answers with the SVG as text', async () => {
  const answer = await tools.export_diagram({ path: 'sales/orders.chd' })
  assert.match(answer.parts[0].text, /^<svg /)
  assert.match(answer.parts[0].text, /Orders/)
  assert.equal(existsSync(join(folder, 'sales', 'orders.svg')), false)
})

test('a PNG comes back as an image, carries the mark and says its size', async () => {
  const answer = await tools.export_diagram({ path: 'sales/orders.chd', format: 'png' })
  assert.equal(answer.binary, true)
  assert.equal(answer.mimeType, 'image/png')
  assert.equal(answer.path, 'sales/orders.png')
  const bytes = Buffer.from(answer.data, 'base64')
  assert.equal(bytes.subarray(1, 4).toString('latin1'), 'PNG')
  assert.ok(hasExportMark('png', bytes))
  assert.ok(answer.width > 100 && answer.height > 20)
  assert.ok(answer.warnings.some((w) => /Inter/.test(w)))
  assert.equal(existsSync(join(folder, 'sales', 'orders.png')), false)
})

test('draw.io and HTML come back as text with the mark', async () => {
  for (const format of ['drawio', 'html']) {
    const answer = await tools.export_diagram({ path: 'sales/orders.chd', format })
    assert.ok(hasExportMark(format, Buffer.from(answer.parts[0].text)), format)
  }
})

test('save writes the file beside the diagram, named after it, and answers with the path only', async () => {
  const answer = await tools.export_diagram({ path: 'sales/orders.chd', save: true })
  assert.deepEqual(
    { path: answer.path, replaced: answer.replaced },
    {
      path: 'sales/orders.svg',
      replaced: false
    }
  )
  assert.equal(answer.parts, undefined)
  const written = readFileSync(join(folder, 'sales', 'orders.svg'))
  assert.ok(hasExportMark('svg', written))
  assert.equal(answer.bytes, written.length)
})

test('a second save replaces the export it made, as SVG and as PNG', async () => {
  for (const format of ['svg', 'png']) {
    const first = await tools.export_diagram({ path: 'sales/orders.chd', format, save: true })
    assert.equal(first.replaced, false)
    const second = await tools.export_diagram({ path: 'sales/orders.chd', format, save: true })
    assert.equal(second.replaced, true)
    assert.ok(hasExportMark(format, readFileSync(join(folder, second.path))))
  }
})

test('a file a person wrote with that name is never replaced', async () => {
  write('sales/orders.svg', '<svg xmlns="http://www.w3.org/2000/svg"><circle r="5"/></svg>')
  write('sales/orders.png', 'not really a png')
  for (const format of ['svg', 'png']) {
    await refusal(
      tools.export_diagram({ path: 'sales/orders.chd', format, save: true }),
      /was not made by an export/
    )
  }
  assert.match(readFileSync(join(folder, 'sales', 'orders.svg'), 'utf-8'), /circle/)
  assert.equal(readFileSync(join(folder, 'sales', 'orders.png'), 'utf-8'), 'not really a png')
})

test('it refuses a path outside the folder, a file that is not a diagram and a format it does not know', async () => {
  write('notes.md', '# hi')
  await refusal(tools.export_diagram({ path: '../outside.chd' }), /outside the folder/)
  await refusal(tools.export_diagram({ path: 'notes.md' }), /must be a \.chd/)
  await refusal(tools.export_diagram({ path: 'sales/orders.chd', format: 'pdf' }), /format must be/)
  await refusal(tools.export_diagram({ path: 'sales/orders.chd', theme: 'blue' }), /theme/)
  await refusal(tools.export_diagram({ path: 'sales/missing.chd' }), /./)
})

test('a diagram that does not parse is refused in words, and nothing is written', async () => {
  write('sales/broken.chd', '{ nope')
  await refusal(tools.export_diagram({ path: 'sales/broken.chd', save: true }), /not a valid \.chd/)
  assert.equal(existsSync(join(folder, 'sales', 'broken.svg')), false)
})

test('the options reach the drawing: a transparent background has no background rectangle', async () => {
  const themed = await tools.export_diagram({ path: 'sales/orders.chd' })
  const clear = await tools.export_diagram({ path: 'sales/orders.chd', background: 'transparent' })
  assert.match(themed.parts[0].text, /<rect width="100%" height="100%"/)
  assert.doesNotMatch(clear.parts[0].text, /<rect width="100%" height="100%"/)
})
