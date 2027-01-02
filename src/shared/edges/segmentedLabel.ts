// A label that follows an edge made of straight segments (step and smoothstep). The corners are sharp
// as far as the label is concerned (smoothstep's small arcs are ignored), and the text flows from one
// segment to the next as in a word processor:
//  - it breaks only at whitespace or after a dash; a word wider than the whole segment it lands on is
//    cut, with a dash where it is cut, and a word that fits an empty segment moves to the next one;
//  - a run keeps clear of a corner by the text's height on the inside of the turn, plus a gap, so two
//    runs never overlap there;
//  - a segment with no room for a whole word, or for a few letters of a cut one, is skipped;
//  - a label too long for the route runs on straight past its ends, as if the line continued.
// The text reads left to right whatever the direction of the route, decided where the text starts (a
// vertical stretch reads bottom to top); a route that bends backwards turns the rest of the label
// upside down. Pure, like followingLabel.ts, and
// measured with the same shared estimate, so the canvas and the exports break at the same places.

import { pointAtRatio, type Point } from '../geometry/pathSampling.ts'
import { measureText, type FontSpec } from '../drawing/textLayout.ts'
import {
  baselineShift,
  layoutFollowingLabel,
  round,
  type FollowingLayout,
  type FollowingRun
} from './followingLabel.ts'

// The fewest letters of a cut word worth setting on a run.
export const MIN_CUT_LETTERS = 3
// The room kept beside a corner, in em, besides what the text needs on the inside of a turn.
const GAP_EM = 0.3

interface Segment {
  a: Point
  dir: Point
  from: number
  to: number
  // The part of the segment's length the text may use. The first segment has no limit before it and
  // the last none after it: a long label runs on straight there.
  lo: number
  hi: number
}

interface Token {
  text: string
  // Whether a space comes before it when it is not the first on its run.
  space: boolean
}

// The corners of a drawn route: the points of a step path, and for a smoothstep path (which has an
// arc at each corner, a quadratic whose control point is the corner) the start, those control points
// and the end. undefined when the path is not made of M, L and Q.
export function routeCorners(path: string): Point[] | undefined {
  const points: Point[] = []
  const controls: Point[] = []
  let end: Point | undefined
  for (const [, command, rest] of path.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const n = (rest.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number)
    if (command === 'M' || command === 'L') {
      if (n.length < 2) return undefined
      end = { x: n[0], y: n[1] }
      points.push(end)
    } else if (command === 'Q') {
      if (n.length < 4) return undefined
      controls.push({ x: n[0], y: n[1] })
      end = { x: n[2], y: n[3] }
    } else return undefined
  }
  if (points.length === 0 || !end) return undefined
  const corners = controls.length === 0 ? points : [points[0], ...controls, end]
  return corners.filter((p, i, all) => i === 0 || p.x !== all[i - 1].x || p.y !== all[i - 1].y)
}

// How far a corner keeps the runs on each side from it, as in the header: on the inside of the turn
// the text's own height on that side, on the outside little, and on the line itself half the height.
function clearance(before: Point, after: Point, offset: number, size: number): number {
  const half = size / 2
  const gap = size * GAP_EM
  if (offset === 0) return half + gap
  const away = Math.abs(offset) * size
  // The text is on the left of the direction of travel (as drawn on a screen) for a raised label.
  const turnsLeft = after.x * before.y - after.y * before.x > 0
  const inside = offset > 0 ? turnsLeft : !turnsLeft
  return inside ? away + half + gap : Math.max(0, half - away) + gap
}

function segmentsOf(corners: Point[], offset: number, size: number): Segment[] {
  const pieces: { a: Point; b: Point; dir: Point; length: number }[] = []
  for (let i = 1; i < corners.length; i++) {
    const a = corners[i - 1]
    const b = corners[i]
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (length < 1e-6) continue
    const dir = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
    const last = pieces[pieces.length - 1]
    // Collinear neighbours are one segment: nothing turns there.
    if (
      last &&
      Math.abs(last.dir.x * dir.y - last.dir.y * dir.x) < 1e-6 &&
      last.dir.x * dir.x + last.dir.y * dir.y > 0
    ) {
      last.b = b
      last.length += length
    } else pieces.push({ a, b, dir, length })
  }
  let at = 0
  const segments = pieces.map((p) => {
    const segment: Segment = {
      a: p.a,
      dir: p.dir,
      from: at,
      to: at + p.length,
      lo: at,
      hi: at + p.length
    }
    at += p.length
    return segment
  })
  for (let i = 0; i + 1 < segments.length; i++) {
    const keep = clearance(segments[i].dir, segments[i + 1].dir, offset, size)
    segments[i].hi -= keep
    segments[i + 1].lo += keep
  }
  if (segments.length > 0) {
    segments[0].lo = -Infinity
    segments[segments.length - 1].hi = Infinity
  }
  return segments
}

// Words, with a break allowed after a dash.
function tokensOf(text: string): Token[] {
  const tokens: Token[] = []
  text
    .split(/\s+/)
    .filter((word) => word !== '')
    .forEach((word, i) => {
      const parts = word.match(/[^-]*-+|[^-]+/g) ?? [word]
      parts.forEach((part, j) => tokens.push({ text: part, space: i > 0 && j === 0 }))
    })
  return tokens
}

interface Setting {
  reversed: boolean
  segments: Segment[]
  placed: Placed[]
  // Whether the text starts on a segment where it reads upright in this direction, and how much of it
  // does.
  startsUpright: boolean
  uprightWidth: number
}

interface Placed {
  text: string
  segment: number
  from: number
  to: number
}

// Sets the text from distance `start` along the route, segment by segment.
function flow(segments: Segment[], tokens: Token[], start: number, font: FontSpec): Placed[] {
  const queue = tokens.map((t) => ({ ...t }))
  const placed: Placed[] = []
  let cursor = start
  for (let s = 0; s < segments.length && queue.length > 0; s++) {
    const { lo, hi, from, to } = segments[s]
    const begin = Math.max(cursor, lo)
    if (hi <= begin) continue
    let text = ''
    while (queue.length > 0) {
      const next = queue[0]
      const candidate = text === '' ? next.text : text + (next.space ? ' ' : '') + next.text
      if (begin + measureText(candidate, font) > hi) break
      text = candidate
      queue.shift()
    }
    if (text === '' && queue.length > 0) {
      const next = queue[0]
      const usable = (Number.isFinite(hi) ? hi : to) - (Number.isFinite(lo) ? lo : from)
      // A word that fits an empty segment of this size waits for the next one.
      if (measureText(next.text, font) <= usable) continue
      // Longer than any room here: cut it, if enough of it fits.
      const letters = [...next.text]
      let fit = 0
      for (let k = 1; k < letters.length; k++) {
        if (begin + measureText(letters.slice(0, k).join('') + '-', font) <= hi) fit = k
        else break
      }
      if (fit < MIN_CUT_LETTERS) continue
      text = letters.slice(0, fit).join('') + '-'
      queue[0] = { text: letters.slice(fit).join(''), space: false }
    }
    if (text === '') continue
    const end = begin + measureText(text, font)
    placed.push({ text, segment: s, from: begin, to: end })
    cursor = end
  }
  return placed
}

export function layoutSegmentedLabel(
  path: string,
  ratio: number,
  text: string,
  font: FontSpec,
  offset: number
): FollowingLayout | undefined {
  const corners = routeCorners(path)
  if (!corners) return layoutFollowingLabel(path, ratio, text, font, offset)
  if (corners.length < 2 || text === '') return undefined

  // Where the label sits along the route's own sharp corners: the drawn path's point at the ratio,
  // projected onto them (a smoothstep path is a little shorter than its corners).
  const lengths = [0]
  for (let i = 1; i < corners.length; i++) {
    lengths.push(
      lengths[i - 1] + Math.hypot(corners[i].x - corners[i - 1].x, corners[i].y - corners[i - 1].y)
    )
  }
  const total = lengths[lengths.length - 1]
  if (total < 1) return undefined
  const here = pointAtRatio(path, ratio)
  let s = 0
  let best = Infinity
  for (let i = 1; i < corners.length; i++) {
    const a = corners[i - 1]
    const b = corners[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const lenSq = dx * dx + dy * dy
    if (lenSq === 0) continue
    const t = Math.max(0, Math.min(1, ((here.x - a.x) * dx + (here.y - a.y) * dy) / lenSq))
    const gap = Math.hypot(here.x - (a.x + t * dx), here.y - (a.y + t * dy))
    if (gap < best) {
      best = gap
      s = lengths[i - 1] + t * Math.sqrt(lenSq)
    }
  }

  const tokens = tokensOf(text)
  if (tokens.length === 0) return undefined
  const width = measureText(text, font)

  // The text is set along the route in one direction or the other, whichever reads upright where it
  // starts (left to right, straight up bottom to top).
  const setIn = (reversed: boolean): Setting | undefined => {
    const segments = segmentsOf(reversed ? [...corners].reverse() : corners, offset, font.size)
    const centre = reversed ? total - s : s
    if (segments.length === 0) return undefined
    // Set it once from where a straight line of the text would start, then again so the middle of what
    // came out (with its skips and wraps) is where the label sits.
    let placed = flow(segments, tokens, centre - width / 2, font)
    if (placed.length === 0) return undefined
    const middle = (placed[0].from + placed[placed.length - 1].to) / 2
    placed = flow(segments, tokens, centre - width / 2 + (centre - middle), font)
    if (placed.length === 0) return undefined
    const upright = (run: Placed): boolean => {
      const { x, y } = segments[run.segment].dir
      return x > 1e-6 || (Math.abs(x) <= 1e-6 && y < 0)
    }
    return {
      reversed,
      segments,
      placed,
      startsUpright: upright(placed[0]),
      uprightWidth: placed.filter(upright).reduce((sum, run) => sum + run.to - run.from, 0)
    }
  }
  let at = 1
  while (at < corners.length - 1 && lengths[at] < s) at += 1
  const along =
    corners[at].x - corners[at - 1].x > 1e-6 ||
    (Math.abs(corners[at].x - corners[at - 1].x) <= 1e-6 && corners[at].y < corners[at - 1].y)
  const first = setIn(!along)
  const second = setIn(along)
  if (!first || !second) return undefined
  // The direction in which the text starts upright; when both (or neither) do, the one with more of
  // the text upright, and then the one the route has where the label sits.
  const better =
    first.startsUpright !== second.startsUpright
      ? first.startsUpright
        ? first
        : second
      : Math.abs(first.uprightWidth - second.uprightWidth) > 1
        ? first.uprightWidth > second.uprightWidth
          ? first
          : second
        : first
  const { reversed, segments, placed } = better

  const pad = font.size * 1.2 + Math.abs(offset) * font.size
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const runs: FollowingRun[] = placed.map((run) => {
    const segment = segments[run.segment]
    const pointAt = (distance: number): Point => ({
      x: segment.a.x + segment.dir.x * (distance - segment.from),
      y: segment.a.y + segment.dir.y * (distance - segment.from)
    })
    // A little path on each side of the run, in case the real text is wider than the estimate.
    const slack = font.size + (run.to - run.from) * 0.15
    const start = pointAt(run.from - slack)
    const end = pointAt(run.to + slack)
    for (const p of [pointAt(run.from), pointAt(run.to)]) {
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x)
      maxY = Math.max(maxY, p.y)
    }
    return {
      text: run.text,
      d: `M${round(start.x)},${round(start.y)} L${round(end.x)},${round(end.y)}`,
      startOffset: round(slack + (run.to - run.from) / 2)
    }
  })
  return {
    runs,
    dy: baselineShift(offset, font.size),
    reversed,
    box: {
      x: round(minX - pad),
      y: round(minY - pad),
      width: round(maxX - minX + pad * 2),
      height: round(maxY - minY + pad * 2)
    }
  }
}

// The layout of a Following label for an edge's routing: the segments flow for step and smoothstep,
// one bent run for every other routing.
export function layoutFollowingOnRoute(
  path: string,
  routingStyle: string | undefined,
  ratio: number,
  text: string,
  font: FontSpec,
  offset: number
): FollowingLayout | undefined {
  return routingStyle === 'step' || routingStyle === 'smoothstep'
    ? layoutSegmentedLabel(path, ratio, text, font, offset)
    : layoutFollowingLabel(path, ratio, text, font, offset)
}
