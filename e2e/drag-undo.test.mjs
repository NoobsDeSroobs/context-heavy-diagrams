import { test } from 'node:test'
import assert from 'node:assert/strict'
import { launch } from './app.mjs'

const entity = (id, label, x) => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  size: { width: 140, height: 60 },
  zIndex: 40,
  data: { label }
})

test('dragging an element, undo and redo, in the built app', { timeout: 60000 }, async (t) => {
  const app = await launch({
    version: 1,
    nodes: [entity('a', 'Billing', 0), entity('b', 'Ticketing', 300)],
    edges: []
  })
  t.after(() => app.close())

  const place = async () => (await app.read()).nodes.find((n) => n.id === 'a').position
  // The window's title carries a mark while there is something to save. Waiting for it keeps the
  // test from pressing Save before the app has taken in the last change.
  const savedPlace = async () => {
    await app.unsaved(true)
    await app.press('s')
    await app.unsaved(false)
    return place()
  }
  const start = await place()

  await app.drag(await app.centre('.react-flow__node[data-id="a"]'), 120, 80)
  const moved = await savedPlace()
  assert.ok(moved.x > start.x && moved.y > start.y, 'the drag moved the element')

  await app.press('z')
  assert.deepEqual(await savedPlace(), start)

  await app.press('z', { shift: true })
  assert.deepEqual(await savedPlace(), moved)
})
