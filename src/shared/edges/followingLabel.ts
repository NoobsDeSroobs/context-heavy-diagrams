// A label that follows its edge: one line of text bent along the path, on a background that wraps the
// letters (the shrinkwrap). This is the layout both the canvas and the SVG export draw from, so they
// agree. It is pure: no DOM, and widths come from the shared estimate (drawing/textLayout.ts).
//
// Reading direction: the text always reads left to right, so a path that runs right to left is drawn
// from its other end, and a vertical stretch reads bottom to top (as a container's label on its
// left side does). That depends on the path's direction at the label position only, so it does
// not change with the direction set.

import { flattenPath, reversePath, type Point } from '../geometry/pathSampling.ts'
import { measureText, type FontSpec } from '../drawing/textLayout.ts'

// "Above the line", as a multiple of the font size (15px at the default 12px font), and what a
// Following label has when it sets no offset of its own.
export const ABOVE_OFFSET = 1.25
export const DEFAULT_FOLLOWING_OFFSET = ABOVE_OFFSET

// The middle of the x-height sits this far (in em) below the baseline: moving the baseline down by it
// puts the middle of the letters on the line when the offset is 0.
const BASELINE_EM = 0.32

// The shrinkwrap is the text stroked thick in the background colour, with a slightly thicker stroke
// in the border colour under it.
const BACKGROUND_STROKE_EM = 0.75
const BORDER_WIDTH = 1

export function followingStrokes(fontSize: number): { background: number; border: number } {
  const background = round(fontSize * BACKGROUND_STROKE_EM)
  return { background, border: round(background + BORDER_WIDTH * 2) }
}

// Whether an edge's label is drawn following the edge: the person chose it.
export function followsItsEdge(style: { labelMode?: string } | undefined): boolean {
  return style?.labelMode === 'following'
}

// A stretch of the text and the path it is set on. The text is anchored at its middle, `startOffset`
// along `d`. A curved edge has one run; a route of straight segments has one per segment the text
// lands on.
export interface FollowingRun {
  text: string
  // The path the run follows, in reading direction, with a straight run on past each end so a label
  // longer than the edge carries on as if the line continued.
  d: string
  startOffset: number
}

export interface FollowingLayout {
  runs: FollowingRun[]
  // The baseline's distance from the path, in pixels; negative raises the text.
  dy: number
  reversed: boolean
  // Room for the drawing (the stretch of path the text covers, with the background and the
  // offset around it), for the extent of an export and the size of the label's element.
  box: { x: number; y: number; width: number; height: number }
}

export const round = (n: number): number => Math.round(n * 1000) / 1000

// The baseline's distance from the path for an offset (a multiple of the font size).
export function baselineShift(offset: number, fontSize: number): number {
  return round((BASELINE_EM - offset) * fontSize)
}

// The lines of a label as one line: a label that follows an edge has no second line.
export function followingText(label: string): string {
  return label
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .join(' ')
}

export function layoutFollowingLabel(
  path: string,
  ratio: number,
  text: string,
  font: FontSpec,
  offset: number
): FollowingLayout | undefined {
  const flat = flattenPath(path).filter(
    (p, i, all) => i === 0 || p.x !== all[i - 1].x || p.y !== all[i - 1].y
  )
  if (flat.length < 2 || text === '') return undefined
  const lengths = [0]
  for (let i = 1; i < flat.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(flat[i].x - flat[i - 1].x, flat[i].y - flat[i - 1].y))
  }
  const total = lengths[lengths.length - 1]
  if (total < 1) return undefined

  const direction = (i: number): Point => {
    const dx = flat[i].x - flat[i - 1].x
    const dy = flat[i].y - flat[i - 1].y
    const length = Math.hypot(dx, dy)
    return { x: dx / length, y: dy / length }
  }
  const s = Math.max(0, Math.min(1, ratio)) * total
  let at = 1
  while (at < flat.length - 1 && lengths[at] < s) at += 1
  const here = direction(at)
  // Left to right; straight up reads bottom to top.
  const reversed = !(here.x > 1e-6 || (Math.abs(here.x) <= 1e-6 && here.y < 0))

  const width = measureText(text, font)
  const reach = width / 2 + font.size
  const first = direction(1)
  const last = direction(flat.length - 1)
  const before = { x: flat[0].x - first.x * reach, y: flat[0].y - first.y * reach }
  const after = {
    x: flat[flat.length - 1].x + last.x * reach,
    y: flat[flat.length - 1].y + last.y * reach
  }
  const rest = path.trim().replace(/^M\s*/i, 'L')
  const extended = `M${round(before.x)},${round(before.y)} ${rest} L${round(after.x)},${round(after.y)}`
  const d = reversed ? reversePath(extended) : extended

  // The drawing's room: the points of the extended path within reach of the text.
  const along = [{ at: -reach, point: before }]
  flat.forEach((point, i) => along.push({ at: lengths[i], point }))
  along.push({ at: total + reach, point: after })
  const from = s - width / 2 - font.size
  const to = s + width / 2 + font.size
  const inside: Point[] = [pointOn(along, from), pointOn(along, to)]
  for (const a of along) if (a.at > from && a.at < to) inside.push(a.point)
  const pad = font.size * 1.2 + Math.abs(offset) * font.size
  const xs = inside.map((p) => p.x)
  const ys = inside.map((p) => p.y)
  const minX = Math.min(...xs) - pad
  const minY = Math.min(...ys) - pad

  return {
    runs: [{ text, d, startOffset: round(reach + (reversed ? total - s : s)) }],
    dy: baselineShift(offset, font.size),
    reversed,
    box: {
      x: round(minX),
      y: round(minY),
      width: round(Math.max(...xs) + pad - minX),
      height: round(Math.max(...ys) + pad - minY)
    }
  }
}

function pointOn(along: { at: number; point: Point }[], distance: number): Point {
  for (let i = 1; i < along.length; i++) {
    if (along[i].at >= distance) {
      const span = along[i].at - along[i - 1].at
      const f = span === 0 ? 0 : Math.max(0, (distance - along[i - 1].at) / span)
      return {
        x: along[i - 1].point.x + (along[i].point.x - along[i - 1].point.x) * f,
        y: along[i - 1].point.y + (along[i].point.y - along[i - 1].point.y) * f
      }
    }
  }
  return along[along.length - 1].point
}
