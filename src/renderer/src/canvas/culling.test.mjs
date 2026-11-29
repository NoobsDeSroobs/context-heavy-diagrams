import test from 'node:test'
import assert from 'node:assert/strict'
import { CULL_ABOVE, DRAW_ALL_BELOW, cullsOffScreen } from './culling.ts'

test('the limits leave room between them', () => {
  assert.ok(DRAW_ALL_BELOW < CULL_ABOVE)
})

test('a small diagram is drawn whole', () => {
  assert.equal(cullsOffScreen(false, 0), false)
  assert.equal(cullsOffScreen(false, 227), false)
  assert.equal(cullsOffScreen(false, CULL_ABOVE), false)
})

test('a large diagram is drawn by the window', () => {
  assert.equal(cullsOffScreen(false, CULL_ABOVE + 1), true)
  assert.equal(cullsOffScreen(true, 1043), true)
})

test('a diagram between the limits stays as it was', () => {
  const between = DRAW_ALL_BELOW + 1
  assert.equal(cullsOffScreen(false, between), false)
  assert.equal(cullsOffScreen(true, between), true)
  assert.equal(cullsOffScreen(true, DRAW_ALL_BELOW), true)
})

test('culling stops only below the lower limit', () => {
  assert.equal(cullsOffScreen(true, DRAW_ALL_BELOW - 1), false)
  assert.equal(cullsOffScreen(true, 0), false)
})

test('adding and removing one element at the upper limit switches once', () => {
  let culling = false
  let switches = 0
  for (const count of [CULL_ABOVE, CULL_ABOVE + 1, CULL_ABOVE, CULL_ABOVE + 1, CULL_ABOVE - 1]) {
    const next = cullsOffScreen(culling, count)
    if (next !== culling) switches++
    culling = next
  }
  assert.equal(switches, 1)
})
