// Run with `npm test`. Which elements a dragged one may line up with.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isInView, mayBeSnapTarget, viewBounds } from './snapTargets.ts'

const box = (left, top, width, height) => ({
  left,
  right: left + width,
  top,
  bottom: top + height,
  centerX: left + width / 2,
  centerY: top + height / 2
})

test('a container snaps only to containers', () => {
  assert.equal(mayBeSnapTarget('container', 'container'), true)
  for (const other of ['entity', 'text', 'line', 'stencil', undefined]) {
    assert.equal(mayBeSnapTarget('container', other), false, String(other))
  }
})

test('the other kinds snap to anything, containers included', () => {
  for (const dragged of ['entity', 'text', 'line', 'stencil', undefined]) {
    for (const other of ['container', 'entity', 'text', 'line', 'stencil', undefined]) {
      assert.equal(mayBeSnapTarget(dragged, other), true, `${dragged} -> ${other}`)
    }
  }
})

test('an element that touches the window is compared, one outside it is not', () => {
  const view = box(0, 0, 1000, 800)
  assert.equal(isInView(box(100, 100, 50, 50), view), true)
  assert.equal(isInView(box(950, 750, 100, 100), view), true) // partly in
  assert.equal(isInView(box(-60, 10, 60, 40), view), true) // touching the left edge
  assert.equal(isInView(box(1001, 10, 60, 40), view), false)
  assert.equal(isInView(box(10, -200, 60, 40), view), false)
  assert.equal(isInView(box(10, 801, 60, 40), view), false)
})

test('an unknown window leaves every element in', () => {
  assert.equal(isInView(box(99999, 99999, 10, 10), null), true)
})

test('the window follows the pan and the zoom', () => {
  // panned 200 right and 100 down, so the flow origin is at (200, 100) on screen
  const panned = viewBounds({ x: 200, y: 100, zoom: 1 }, 1000, 800)
  assert.equal(panned.left, -200)
  assert.equal(panned.top, -100)
  assert.equal(panned.right, 800)
  assert.equal(panned.bottom, 700)
  // zoomed out to half: the same screen shows twice the flow
  const zoomed = viewBounds({ x: 0, y: 0, zoom: 0.5 }, 1000, 800)
  assert.equal(zoomed.right, 2000)
  assert.equal(zoomed.bottom, 1600)
})
