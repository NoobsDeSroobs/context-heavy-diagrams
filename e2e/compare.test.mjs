import { test } from 'node:test'
import assert from 'node:assert/strict'
import { entity, launch } from './app.mjs'

// The compare window, which only the built app opens.

const diagram = (nodes) => ({ version: 1, nodes, edges: [] })
const both = [entity('a', 'Billing', 0), entity('b', 'Ticketing', 300)]

test('the compare window opens with the whole diagram in view', async (t) => {
  const app = await launch(diagram(both))
  t.after(() => app.close())
  const { page } = app
  await page.locator('.react-flow__node').first().waitFor()

  const opened = page.context().waitForEvent('page')
  await page.evaluate((session) => window.api.openCompareWindow(session), {
    base: diagram(both),
    next: diagram([both[0]]),
    diagramPath: null,
    title: 'one removed'
  })
  const compare = await opened
  await compare.locator('.react-flow__node[data-id="b"]').waitFor()
  await compare.waitForTimeout(1000)

  const pane = await compare.locator('.react-flow__pane').boundingBox()
  for (const id of ['a', 'b']) {
    const box = await compare.locator(`.react-flow__node[data-id="${id}"]`).boundingBox()
    assert.ok(box.x >= pane.x && box.x + box.width <= pane.x + pane.width, `${id} is in view`)
  }
})
