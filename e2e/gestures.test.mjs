import { test } from 'node:test'
import assert from 'node:assert/strict'
import { entity, launch } from './app.mjs'

// One test per kind of gesture, each with undo. These need true layout, which only the built app
// has.

const twoEntities = (edges = []) => ({
  version: 1,
  nodes: [entity('a', 'Billing', 0), entity('b', 'Ticketing', 300)],
  edges
})

const link = () => ({
  id: 'e1',
  type: 'labeled',
  source: 'a',
  target: 'b',
  sourceHandle: 'right',
  targetHandle: 'left'
})

async function open(t, diagram) {
  const app = await launch(diagram)
  t.after(() => app.close())
  await app.page.locator('.react-flow__node').first().waitFor()
  // Frame the diagram again once the window has settled: it may still be growing when the diagram
  // is first framed, and a textbox can then be left outside the view.
  await app.page.waitForTimeout(1000)
  await app.page.locator('.react-flow__controls-fitview').click()
  return app
}

const node = (page, id) => page.locator(`.react-flow__node[data-id="${id}"]`)

async function centre(locator) {
  const box = await locator.boundingBox()
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 10 })
  await page.mouse.up()
}

const by = (point, x, y) => ({ x: point.x + x, y: point.y + y })

// The saved diagram goes back with one undo, however far the mouse went, and comes again with one
// redo. `of` picks the part the gesture changes; returns that part before and after.
async function undoAndRedo(app, of, gesture) {
  const before = of(await app.read())
  await gesture()
  const after = of(await app.save())
  assert.notDeepEqual(after, before, 'the gesture changed the diagram')

  await app.page.keyboard.press('ControlOrMeta+z')
  assert.deepEqual(of(await app.save()), before, 'undo')

  await app.page.keyboard.press('ControlOrMeta+Shift+Z')
  assert.deepEqual(of(await app.save()), after, 'redo')
  return { before, after }
}

const nodeA = (diagram) => diagram.nodes.find((n) => n.id === 'a')

test('moving an element', { timeout: 60000 }, async (t) => {
  const app = await open(t, twoEntities())
  const { before, after } = await undoAndRedo(
    app,
    (d) => nodeA(d).position,
    async () => {
      const from = await centre(node(app.page, 'a'))
      await drag(app.page, from, by(from, 120, 80))
    }
  )
  assert.ok(after.x > before.x && after.y > before.y)
})

test('resizing an element', { timeout: 60000 }, async (t) => {
  const app = await open(t, twoEntities())
  const { before, after } = await undoAndRedo(
    app,
    (d) => nodeA(d).size,
    async () => {
      await node(app.page, 'a').click()
      const corner = node(app.page, 'a').locator('.react-flow__resize-control.handle.bottom.right')
      const from = await centre(corner)
      await drag(app.page, from, by(from, 80, 60))
    }
  )
  assert.ok(after.width > before.width && after.height > before.height)
})

test('rotating a textbox', { timeout: 60000 }, async (t) => {
  const diagram = twoEntities()
  diagram.nodes[0] = { ...entity('a', 'A textbox', 0), type: 'text' }
  const app = await open(t, diagram)
  await undoAndRedo(
    app,
    (d) => nodeA(d).rotation ?? 0,
    async () => {
      await node(app.page, 'a').click()
      const handle = node(app.page, 'a').locator('.text-node-rotate-handle')
      const from = await centre(handle)
      await drag(app.page, from, by(from, 90, 90))
    }
  )
})

// The point is added from the menu, in the middle between the two elements.
async function bendPoint(t) {
  const app = await open(t, twoEntities([link()]))
  const { page } = app
  const from = await centre(node(page, 'a'))
  const to = await centre(node(page, 'b'))
  const middle = { x: (from.x + to.x) / 2, y: from.y }
  await page.mouse.click(middle.x, middle.y, { button: 'right' })
  await page.getByRole('button', { name: 'Add point here' }).click()
  await app.save()
  await page.mouse.move(middle.x, middle.y)
  return { app, point: await centre(page.locator('.edge-bend-point')) }
}

test('dragging a bend point', { timeout: 60000 }, async (t) => {
  const { app, point } = await bendPoint(t)
  await undoAndRedo(
    app,
    (d) => d.edges[0].points,
    () => drag(app.page, point, by(point, 0, 90))
  )
})

test('pressing a bend point without dragging it', { timeout: 60000 }, async (t) => {
  const { app, point } = await bendPoint(t)
  await app.page.mouse.click(point.x, point.y)
  await app.page.waitForTimeout(500)
  assert.equal((await app.page.title()).startsWith('•'), false, 'nothing to save')
})

test('dragging a segment of a stepped edge', { timeout: 60000 }, async (t) => {
  const diagram = twoEntities([{ ...link(), style: { routingStyle: 'step' } }])
  diagram.nodes[1].position.y = 200
  const app = await open(t, diagram)
  const { page } = app
  await undoAndRedo(
    app,
    (d) => d.edges[0].points ?? [],
    async () => {
      const from = await centre(node(page, 'a'))
      const to = await centre(node(page, 'b'))
      // The handles show on a hovered or selected edge.
      await page.mouse.click((from.x + to.x) / 2, (from.y + to.y) / 2)
      const handle = await centre(page.locator('.edge-segment-handle-v').first())
      await drag(page, handle, by(handle, 60, 0))
    }
  )
})

test('dragging a point of a line', { timeout: 60000 }, async (t) => {
  const diagram = twoEntities()
  diagram.nodes.push({
    id: 'l',
    type: 'line',
    position: { x: 0, y: 150 },
    size: { width: 200, height: 20 },
    data: {
      points: [
        { x: 0, y: 0 },
        { x: 200, y: 0 }
      ]
    }
  })
  const app = await open(t, diagram)
  const { page } = app
  await undoAndRedo(
    app,
    (d) => d.nodes.find((n) => n.id === 'l').data.points,
    async () => {
      // The points show on a selected line: click half way along it.
      const [a, b] = [await node(page, 'a').boundingBox(), await node(page, 'b').boundingBox()]
      const zoom = a.width / 140
      await page.mouse.click(a.x + 100 * zoom, b.y + 150 * zoom)
      const point = await centre(page.locator('.line-node-point').last())
      await drag(page, point, by(point, 0, 80))
    }
  )
})

test("dragging a behaviour's free label", { timeout: 60000 }, async (t) => {
  const diagram = twoEntities()
  diagram.nodes[0] = {
    id: 'a',
    type: 'stencil',
    position: { x: 0, y: 0 },
    size: { width: 60, height: 60 },
    data: {
      label: 'Begin',
      kind: 'event-start',
      labelPosition: 'free',
      labelOffset: { x: 0, y: 60 }
    }
  }
  const app = await open(t, diagram)
  const { page } = app
  await undoAndRedo(
    app,
    (d) => nodeA(d).data.labelOffset,
    async () => {
      // The label drags once its element is selected.
      await node(page, 'a').click({ position: { x: 10, y: 10 } })
      const from = await centre(node(page, 'a').getByText('Begin'))
      await drag(page, from, by(from, 80, 40))
    }
  )
})

test('sliding a label along its edge', { timeout: 60000 }, async (t) => {
  const app = await open(t, twoEntities([{ ...link(), label: 'calls' }]))
  const { page } = app
  await undoAndRedo(
    app,
    (d) => d.edges[0].style?.labelPosition ?? 0.5,
    async () => {
      const from = await centre(page.locator('.edge-label-text'))
      await page.keyboard.down('Alt')
      await drag(page, from, by(from, 60, 0))
      await page.keyboard.up('Alt')
    }
  )
})

test('connecting two elements', { timeout: 60000 }, async (t) => {
  const app = await open(t, twoEntities())
  const { page } = app
  await undoAndRedo(
    app,
    (d) => d.edges.map((e) => [e.source, e.target]),
    async () => {
      await node(page, 'a').hover()
      const from = await centre(node(page, 'a').locator('[data-handleid="right"]').first())
      const to = await centre(node(page, 'b').locator('[data-handleid="left"]').first())
      await drag(page, from, to)
    }
  )
})

test('moving an end of an edge to another element', { timeout: 60000 }, async (t) => {
  const diagram = twoEntities([link()])
  diagram.nodes.push(entity('c', 'Payments', 150))
  diagram.nodes[2].position.y = 200
  const app = await open(t, diagram)
  const { page } = app
  await undoAndRedo(
    app,
    (d) => d.edges.map((e) => [e.source, e.target]),
    async () => {
      const from = await centre(page.locator('.react-flow__edgeupdater-target'))
      await node(page, 'c').hover()
      const to = await centre(node(page, 'c').locator('[data-handleid="top"]').first())
      await drag(page, from, to)
    }
  )
})

test('dragging a connection onto empty canvas', { timeout: 60000 }, async (t) => {
  const app = await open(t, twoEntities())
  const { page } = app
  await undoAndRedo(
    app,
    (d) => [d.nodes.length, d.edges.length],
    async () => {
      await node(page, 'a').hover()
      const from = await centre(node(page, 'a').locator('[data-handleid="bottom"]').first())
      await drag(page, from, by(from, 0, 200))
      // The new element opens with its name field: leave it, so that Ctrl+Z reaches the diagram.
      await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA')
      await page.keyboard.press('Escape')
    }
  )
})

test('nudging with the arrow keys', { timeout: 60000 }, async (t) => {
  const app = await open(t, twoEntities())
  await node(app.page, 'a').click()
  // Several presses in a row are one step.
  const { before, after } = await undoAndRedo(
    app,
    (d) => nodeA(d).position,
    async () => {
      for (let i = 0; i < 4; i++) await app.page.keyboard.press('ArrowRight')
    }
  )
  assert.ok(after.x > before.x)
})

test('shift-clicking selects no text of the window', { timeout: 60000 }, async (t) => {
  const app = await open(t, twoEntities())
  await app.page.getByText('View', { exact: true }).click()
  await app.page.getByText(/^Diagnostics/).click()
  const selected = () => app.page.evaluate(() => window.getSelection().toString())

  // A click low in the panel, then a Shift+click on the canvas.
  const panel = app.page.locator('.diagnostics-panel-body')
  const box = await panel.boundingBox()
  await app.page.mouse.click(box.x + box.width - 20, box.y + box.height - 20)
  // Empty canvas: a Shift+click on an element does not stretch a selection.
  const pane = await app.page.locator('.react-flow__pane').boundingBox()
  await app.page.keyboard.down('Shift')
  await app.page.mouse.click(pane.x + 60, pane.y + 80)
  await app.page.keyboard.up('Shift')
  assert.equal(await selected(), '')
})
