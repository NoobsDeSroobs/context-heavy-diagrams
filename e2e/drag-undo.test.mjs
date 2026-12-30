import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launch } from './app.mjs'

const entity = (id, label, x) => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  size: { width: 140, height: 60 },
  zIndex: 40,
  data: { label }
})

const twoEntities = () => ({
  version: 1,
  nodes: [entity('a', 'Billing', 0), entity('b', 'Ticketing', 300)],
  edges: []
})

async function open(t) {
  const app = await launch(twoEntities())
  t.after(() => app.close())
  return app
}

test('dragging an element, undo and redo', { timeout: 60000 }, async (t) => {
  const app = await open(t)
  const { page } = app
  const node = page.locator('.react-flow__node[data-id="a"]')
  const place = async () => (await app.read()).nodes.find((n) => n.id === 'a').position
  // Waiting for the unsaved mark keeps the test from pressing Save before the app has taken in
  // the last change.
  const savedPlace = async () => {
    await app.unsaved(true)
    await page.keyboard.press('ControlOrMeta+s')
    await app.unsaved(false)
    return place()
  }
  const start = await place()

  await node.hover()
  const box = await node.boundingBox()
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.down()
  await page.mouse.move(from.x + 120, from.y + 80, { steps: 10 })
  await page.mouse.up()
  const moved = await savedPlace()
  assert.ok(moved.x > start.x && moved.y > start.y, 'the drag moved the element')

  await page.keyboard.press('ControlOrMeta+z')
  assert.deepEqual(await savedPlace(), start)

  await page.keyboard.press('ControlOrMeta+Shift+Z')
  assert.deepEqual(await savedPlace(), moved)
})

test('exporting to SVG', { timeout: 60000 }, async (t) => {
  const app = await open(t)
  const { page } = app
  const target = join(app.folder, 'out.svg')
  await app.saveDialogAnswers(target)

  await page.getByRole('button', { name: 'File', exact: true }).click()
  await page.getByText('Export', { exact: true }).hover()
  await page.getByText('SVG…').click()
  await page.getByRole('button', { name: 'Export…' }).click()

  let svg = ''
  for (let tries = 0; tries < 100 && !svg.includes('</svg>'); tries += 1) {
    await page.waitForTimeout(100)
    svg = await readFile(target, 'utf-8').catch(() => '')
  }
  assert.ok(svg.includes('Billing') && svg.includes('Ticketing'), 'both elements are drawn')
})
