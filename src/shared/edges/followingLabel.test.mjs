import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ABOVE_OFFSET,
  followingStrokes,
  followingText,
  layoutFollowingLabel
} from './followingLabel.ts'

const font = { size: 12, weight: 'normal' }

test('a label has one line: the lines are joined with a space', () => {
  assert.equal(
    followingText('reads from\n  the queue \n\nand writes'),
    'reads from the queue and writes'
  )
  assert.equal(followingText(''), '')
})

test('a path that runs left to right is drawn as it is, with the text in the middle', () => {
  const layout = layoutFollowingLabel('M0,0 L200,0', 0.5, 'hello', font, 0)
  assert.equal(layout.reversed, false)
  assert.match(layout.runs[0].d, /^M-[\d.]+,0 L0,0 L200,0 L[\d.]+,0$/)
  // the run on before the start is `reach` long, and the middle of the text is 100 past the start
  const reach = Number(layout.runs[0].d.match(/^M-([\d.]+)/)[1])
  assert.equal(layout.runs[0].startOffset, reach + 100)
})

test('a path that runs right to left is drawn from its other end so the text reads upright', () => {
  const layout = layoutFollowingLabel('M200,0 L0,0', 0.25, 'hello', font, 0)
  assert.equal(layout.reversed, true)
  assert.match(layout.runs[0].d, /^M-[\d.]+,0 L0,0 L200,0 L[\d.]+,0$/)
  // a quarter of the way along the original is three quarters along the reversed path
  const reach = Number(layout.runs[0].d.match(/^M-([\d.]+)/)[1])
  assert.equal(layout.runs[0].startOffset, reach + 150)
})

test('a vertical stretch reads from the bottom to the top', () => {
  assert.equal(layoutFollowingLabel('M0,200 L0,0', 0.5, 'up', font, 0).reversed, false)
  assert.equal(layoutFollowingLabel('M0,0 L0,200', 0.5, 'down', font, 0).reversed, true)
})

test("the direction is the path's at the label position", () => {
  // runs right, then back left: the label at the start reads forward, at the end it is turned over
  const path = 'M0,0 L100,0 L0,40'
  assert.equal(layoutFollowingLabel(path, 0.1, 'x', font, 0).reversed, false)
  assert.equal(layoutFollowingLabel(path, 0.9, 'x', font, 0).reversed, true)
})

test('the offset is a multiple of the font size, positive raising the text', () => {
  const on = layoutFollowingLabel('M0,0 L200,0', 0.5, 'a', font, 0)
  const above = layoutFollowingLabel('M0,0 L200,0', 0.5, 'a', font, ABOVE_OFFSET)
  const below = layoutFollowingLabel('M0,0 L200,0', 0.5, 'a', font, -1)
  assert.equal(on.dy, 3.84)
  assert.equal(above.dy, -11.16)
  assert.equal(below.dy, 15.84)
  const big = layoutFollowingLabel(
    'M0,0 L200,0',
    0.5,
    'a',
    { size: 24, weight: 'normal' },
    ABOVE_OFFSET
  )
  assert.equal(big.dy, -22.32)
})

test('a label longer than its edge runs on straight past the ends', () => {
  const long = 'a label far longer than the little edge it sits on'
  const layout = layoutFollowingLabel('M0,0 L40,0', 0.5, long, font, 0)
  assert.ok(layout.box.x < -100 && layout.box.x + layout.box.width > 140)
})

test('the box covers the stretch under the text and the room for the offset', () => {
  const near = layoutFollowingLabel('M0,0 L400,0', 0.5, 'abc', font, 0)
  const raised = layoutFollowingLabel('M0,0 L400,0', 0.5, 'abc', font, 3)
  assert.ok(near.box.x < 200 && near.box.x + near.box.width > 200)
  assert.ok(raised.box.height > near.box.height)
})

test('there is nothing to lay out for no text or no path', () => {
  assert.equal(layoutFollowingLabel('M0,0 L100,0', 0.5, '', font, 0), undefined)
  assert.equal(layoutFollowingLabel('M5,5', 0.5, 'x', font, 0), undefined)
})

test('the background strokes scale with the font', () => {
  assert.deepEqual(followingStrokes(12), { background: 9, border: 11 })
  assert.deepEqual(followingStrokes(20), { background: 15, border: 17 })
})
