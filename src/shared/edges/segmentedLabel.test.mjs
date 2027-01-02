import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MIN_CUT_LETTERS,
  layoutFollowingOnRoute,
  layoutSegmentedLabel,
  routeCorners
} from './segmentedLabel.ts'
import { measureText } from '../drawing/textLayout.ts'

const font = { size: 12, weight: 'normal' }
// A step route: right 200, down 100, right 200 (the label's middle is on the vertical stretch).
const Z = 'M0,0 L200,0 L200,100 L400,100'
// Right 100, down 300, right 100: the middle is a long vertical stretch.
const TALL = 'M0,0 L100,0 L100,300 L200,300'
const words = (layout) => layout.runs.map((run) => run.text).join(' ')
// The two ends of a run's path.
const ends = (run) => {
  const [x1, y1, x2, y2] = run.d.match(/-?[\d.]+/g).map(Number)
  return { from: { x: x1, y: y1 }, to: { x: x2, y: y2 }, length: Math.hypot(x2 - x1, y2 - y1) }
}

test('the corners of a step route are its points, and of a smoothstep route the arcs control points', () => {
  assert.deepEqual(routeCorners('M0,0 L100,0 L100,50 L200,50'), [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 50 },
    { x: 200, y: 50 }
  ])
  assert.deepEqual(
    routeCorners('M0,0 L90,0 Q100,0 100,10 L100,40 Q100,50 110,50 L200,50'),
    routeCorners('M0,0 L100,0 L100,50 L200,50')
  )
  assert.equal(routeCorners('M0,0 C10,0 20,10 30,10'), undefined)
})

test('a label that fits one segment is one run on it, in the middle', () => {
  const layout = layoutSegmentedLabel('M0,0 L400,0 L400,100', 0.25, 'reads from', font, 0)
  assert.equal(layout.runs.length, 1)
  assert.equal(layout.runs[0].text, 'reads from')
  assert.equal(layout.reversed, false)
  const { from, to } = ends(layout.runs[0])
  assert.equal(from.y, 0)
  assert.equal(to.y, 0)
  assert.ok(to.x > from.x && to.x < 200)
})

test('a label that does not fit continues on the next segments, breaking between words', () => {
  const text = 'a label that is long enough to cross the corners of the route'
  const layout = layoutSegmentedLabel(Z, 0.5, text, font, 1.25)
  assert.ok(layout.runs.length >= 3)
  assert.equal(words(layout), text)
  // every run is a whole number of words
  for (const run of layout.runs) assert.doesNotMatch(run.text, /^\s|\s$/)
})

test('a run keeps clear of a corner more on the inside of a turn than on the line', () => {
  const text = 'a label that is long enough to cross the corners of the route'
  // The first run ends at the first corner (200,0) when the label starts on the horizontal stretch.
  const gap = (offset) => {
    const layout = layoutSegmentedLabel('M0,0 L200,0 L200,300 L400,300', 0.2, text, font, offset)
    const run = layout.runs[0]
    const { from } = ends(run)
    return 200 - (from.x + run.startOffset + measureText(run.text, font) / 2)
  }
  assert.ok(gap(0) > 0)
  // Raised text sits on the outside of this right turn, lowered text on the inside.
  assert.ok(gap(-1.25) > gap(1.25))
})

test('a word that fits an empty segment moves to the next one whole', () => {
  const layout = layoutSegmentedLabel(TALL, 0.5, 'aaaa bbbbbbbbbbbbbbbb cccc', font, 0)
  for (const run of layout.runs) {
    for (const word of run.text.split(' ')) assert.match(word, /^(a+|b+|c+)$/)
  }
  assert.equal(words(layout), 'aaaa bbbbbbbbbbbbbbbb cccc')
})

test('a word wider than the segment is cut with a dash', () => {
  // Every segment is 60 long; a 32 letter word cannot sit on one.
  const word = 'internationalizationofeverything'
  const layout = layoutSegmentedLabel('M0,0 L60,0 L60,60 L120,60', 0.5, word, font, 0)
  assert.ok(layout.runs.length >= 2)
  const cut = layout.runs.slice(0, -1)
  for (const run of cut) {
    assert.match(run.text, /-$/)
    assert.ok(run.text.length - 1 >= MIN_CUT_LETTERS)
  }
  assert.equal(
    layout.runs.map((run) => run.text.replace(/-$/, '')).join(''),
    word,
    'nothing is lost or repeated'
  )
})

test('a break is allowed after a dash', () => {
  const layout = layoutSegmentedLabel(TALL, 0.5, 'read-only-access-to-the-queue-of-jobs', font, 0)
  assert.equal(layout.runs.map((run) => run.text).join(''), 'read-only-access-to-the-queue-of-jobs')
  for (const run of layout.runs.slice(0, -1)) assert.match(run.text, /-$/)
})

test('a jog too short for the text is skipped and the label sits on its neighbours', () => {
  const route = 'M0,0 L200,0 L200,10 L400,10'
  const layout = layoutSegmentedLabel(
    route,
    0.5,
    'reads from the queue and writes to it',
    font,
    1.25
  )
  assert.equal(words(layout), 'reads from the queue and writes to it')
  // no run is on the 10 px jog
  for (const run of layout.runs) {
    assert.equal(ends(run).from.y, ends(run).to.y, 'on a horizontal stretch')
  }
  // the label reads left to right although the jog points down
  assert.equal(layout.reversed, false)
})

test('a label longer than the whole route runs on straight past its ends', () => {
  const text = 'a label far longer than the little route it sits on, so it runs on'
  const layout = layoutSegmentedLabel('M0,0 L40,0 L40,30', 0.5, text, font, 0)
  assert.equal(words(layout), text)
  assert.ok(layout.box.x < -50 || layout.box.y + layout.box.height > 100)
})

test('the text reads left to right, and a vertical stretch bottom to top', () => {
  assert.equal(layoutSegmentedLabel('M0,0 L300,0 L300,100', 0.2, 'abc', font, 0).reversed, false)
  assert.equal(layoutSegmentedLabel('M300,100 L300,0 L0,0', 0.8, 'abc', font, 0).reversed, true)
  assert.equal(layoutSegmentedLabel('M300,0 L0,0 L0,100', 0.2, 'abc', font, 0).reversed, true)
  assert.equal(layoutSegmentedLabel(Z, 0.5, 'abc', font, 0).reversed, true)
  assert.equal(layoutSegmentedLabel('M0,0 L0,200 L100,200', 0.25, 'abc', font, 0).reversed, true)
})

test('the direction is set where the text starts, so a long label on a Z route reads upright along it', () => {
  const text = 'a label that is long enough to cross the corners of the route'
  const layout = layoutSegmentedLabel(Z, 0.5, text, font, 1.25)
  assert.equal(layout.reversed, false)
  const first = ends(layout.runs[0])
  const last = ends(layout.runs[layout.runs.length - 1])
  // it starts on the first horizontal stretch and ends on the last, both running left to right
  assert.ok(first.to.x > first.from.x && first.from.y === first.to.y)
  assert.ok(last.to.x > last.from.x && last.from.y === last.to.y)
  // the same route drawn from the other end sets the same runs
  const mirrored = layoutSegmentedLabel('M400,100 L200,100 L200,0 L0,0', 0.5, text, font, 1.25)
  assert.equal(mirrored.reversed, true)
  assert.deepEqual(
    mirrored.runs.map((run) => run.text),
    layout.runs.map((run) => run.text)
  )
})

test('a smoothstep route is laid out on its sharp corners', () => {
  const sharp = layoutSegmentedLabel('M0,0 L100,0 L100,60 L200,60', 0.5, 'hi', font, 0)
  const rounded = layoutSegmentedLabel(
    'M0,0 L90,0 Q100,0 100,10 L100,50 Q100,60 110,60 L200,60',
    0.5,
    'hi',
    font,
    0
  )
  assert.equal(rounded.runs.length, sharp.runs.length)
  assert.equal(rounded.reversed, sharp.reversed)
})

test('the runs are anchored in the middle of a straight path with room on both sides', () => {
  const layout = layoutSegmentedLabel(Z, 0.1, 'reads', font, 0)
  const [run] = layout.runs
  const { length } = ends(run)
  assert.ok(Math.abs(run.startOffset - length / 2) < 0.01)
  assert.ok(length > measureText('reads', font))
})

test('other routings keep one bent run, and an empty label has no layout', () => {
  const curve = layoutFollowingOnRoute('M0,0 C100,0 100,100 200,100', undefined, 0.5, 'hi', font, 0)
  assert.equal(curve.runs.length, 1)
  const step = layoutFollowingOnRoute(Z, 'step', 0.5, 'hi', font, 0)
  assert.equal(step.runs[0].d.split('L').length, 2)
  assert.equal(layoutSegmentedLabel(Z, 0.5, '   ', font, 0), undefined)
})
