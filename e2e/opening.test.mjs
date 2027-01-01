import { test } from 'node:test'
import assert from 'node:assert/strict'
import { entity, launch } from './app.mjs'

// Text with no size of its own is the last to be measured.
const diagram = () => ({
  version: 1,
  nodes: [
    entity('a', 'Billing', 0),
    entity('b', 'Ticketing', 300),
    {
      id: 't',
      type: 'text',
      position: { x: 0, y: -600 },
      zIndex: 50,
      data: { label: 'A title far above everything' }
    }
  ],
  edges: []
})

test('a diagram opens with every element in view', { timeout: 90000 }, async (t) => {
  const app = await launch(diagram())
  t.after(() => app.close())
  await app.page.waitForFunction(() => {
    const pane = document.querySelector('.react-flow')?.getBoundingClientRect()
    const nodes = [...document.querySelectorAll('.react-flow__node')]
    return (
      nodes.length === 3 &&
      nodes.every((node) => {
        const box = node.getBoundingClientRect()
        return box.top >= pane.top && box.bottom <= pane.bottom && box.left >= pane.left
      })
    )
  })
  assert.equal(await app.page.locator('.react-flow__node').count(), 3)
})
