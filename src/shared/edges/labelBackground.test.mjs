import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  cleanLabelBackground,
  layoutHorizontalLabel,
  resolveLabelBackground
} from './labelBackground.ts'

const font = { size: 12, weight: 'normal' }

test('a diagram that sets nothing has a box on a horizontal label and a shrinkwrap on a following one', () => {
  assert.deepEqual(resolveLabelBackground(undefined), {
    horizontal: 'box',
    following: 'shrinkwrap'
  })
  assert.deepEqual(resolveLabelBackground({}), { horizontal: 'box', following: 'shrinkwrap' })
})

test('each setting is read on its own, and a value that is not known is the default', () => {
  assert.deepEqual(resolveLabelBackground({ horizontal: 'shrinkwrap' }), {
    horizontal: 'shrinkwrap',
    following: 'shrinkwrap'
  })
  assert.deepEqual(resolveLabelBackground({ following: 'none' }), {
    horizontal: 'box',
    following: 'none'
  })
  // a following label has no box, and a horizontal one no "none"
  assert.deepEqual(resolveLabelBackground({ horizontal: 'none', following: 'box' }), {
    horizontal: 'box',
    following: 'shrinkwrap'
  })
  assert.deepEqual(resolveLabelBackground({ horizontal: 'glow' }), {
    horizontal: 'box',
    following: 'shrinkwrap'
  })
})

test('what is written keeps the values this version knows and nothing else', () => {
  assert.equal(cleanLabelBackground(undefined), undefined)
  assert.equal(cleanLabelBackground({}), undefined)
  assert.equal(cleanLabelBackground({ horizontal: 'glow' }), undefined)
  assert.deepEqual(cleanLabelBackground({ horizontal: 'shrinkwrap', following: 'glow' }), {
    horizontal: 'shrinkwrap'
  })
  assert.deepEqual(cleanLabelBackground({ following: 'none' }), { following: 'none' })
})

test('a horizontal shrinkwrap has a run for each line, centred on the label', () => {
  const layout = layoutHorizontalLabel({ x: 100, y: 50 }, 'reads from\nthe queue', font)
  assert.equal(layout.runs.length, 2)
  assert.deepEqual(
    layout.runs.map((run) => run.text),
    ['reads from', 'the queue']
  )
  const ys = layout.runs.map((run) => Number(run.d.match(/^M-?[\d.]+,(-?[\d.]+)/)[1]))
  // the two lines are a line height apart, either side of the label's centre
  assert.ok(Math.abs(ys[0] + ys[1] - 100) < 0.01)
  assert.ok(ys[1] > ys[0])
  for (const run of layout.runs) {
    const [x1, , x2] = run.d.match(/-?[\d.]+/g).map(Number)
    assert.ok(Math.abs((x1 + x2) / 2 - 100) < 0.01, 'each run is centred on x')
    assert.ok(Math.abs(run.startOffset - (x2 - x1) / 2) < 0.01)
  }
  assert.equal(layout.reversed, false)
  assert.ok(layout.box.x < 100 && layout.box.x + layout.box.width > 100)
  assert.ok(layout.box.y < 50 && layout.box.y + layout.box.height > 50)
})

test('a blank line takes room but is not drawn, and a label with no text has no layout', () => {
  const layout = layoutHorizontalLabel({ x: 0, y: 0 }, 'one\n\ntwo', font)
  assert.deepEqual(
    layout.runs.map((run) => run.text),
    ['one', 'two']
  )
  const ys = layout.runs.map((run) => Number(run.d.match(/^M-?[\d.]+,(-?[\d.]+)/)[1]))
  assert.ok(ys[1] - ys[0] > 12 * 1.6 * 1.5, 'the blank line is between them')
  assert.equal(layoutHorizontalLabel({ x: 0, y: 0 }, '  \n ', font), undefined)
  assert.equal(layoutHorizontalLabel({ x: 0, y: 0 }, '', font), undefined)
})
