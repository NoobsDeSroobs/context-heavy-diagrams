// What sits behind the text of an edge label (a setting of the diagram: edges/schema.ts), and the
// layout of a horizontal label's shrinkwrap. Pure, like followingLabel.ts: the canvas and the SVG and
// HTML exports draw from the same layout.

import type { Point } from '../geometry/pathSampling.ts'
import { LINE_HEIGHT_EM, measureText, type FontSpec } from '../drawing/textLayout.ts'
import { baselineShift, round, type FollowingLayout, type FollowingRun } from './followingLabel.ts'
import type {
  EdgeLabelBackground,
  FollowingLabelBackground,
  HorizontalLabelBackground
} from './schema.ts'

export const HORIZONTAL_BACKGROUNDS: readonly HorizontalLabelBackground[] = ['box', 'shrinkwrap']
export const FOLLOWING_BACKGROUNDS: readonly FollowingLabelBackground[] = ['none', 'shrinkwrap']
export const DEFAULT_HORIZONTAL_BACKGROUND: HorizontalLabelBackground = 'box'
export const DEFAULT_FOLLOWING_BACKGROUND: FollowingLabelBackground = 'shrinkwrap'

export interface ResolvedLabelBackground {
  horizontal: HorizontalLabelBackground
  following: FollowingLabelBackground
}

// The setting with its defaults, a value that is not known read as the default.
export function resolveLabelBackground(
  setting: EdgeLabelBackground | undefined
): ResolvedLabelBackground {
  const horizontal = HORIZONTAL_BACKGROUNDS.find((v) => v === setting?.horizontal)
  const following = FOLLOWING_BACKGROUNDS.find((v) => v === setting?.following)
  return {
    horizontal: horizontal ?? DEFAULT_HORIZONTAL_BACKGROUND,
    following: following ?? DEFAULT_FOLLOWING_BACKGROUND
  }
}

// The setting as it is written: only the values this version knows, nothing when there are none.
export function cleanLabelBackground(
  setting: EdgeLabelBackground | undefined
): EdgeLabelBackground | undefined {
  const horizontal = HORIZONTAL_BACKGROUNDS.find((v) => v === setting?.horizontal)
  const following = FOLLOWING_BACKGROUNDS.find((v) => v === setting?.following)
  if (!horizontal && !following) return undefined
  return { ...(horizontal ? { horizontal } : {}), ...(following ? { following } : {}) }
}

// A horizontal label drawn as a shrinkwrap: each line is its own run, centred on `centre`, with the
// shrinkwrap wrapping each line's letters on its own (where the box is one rectangle round all of
// them). The runs are straight, so the same drawing as a label that follows its edge serves.
export function layoutHorizontalLabel(
  centre: Point,
  label: string,
  font: FontSpec
): FollowingLayout | undefined {
  const lines = label
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
  const lineHeight = font.size * LINE_HEIGHT_EM
  const runs: FollowingRun[] = []
  const pad = font.size * 1.2
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  lines.forEach((line, i) => {
    if (line === '') return
    const y = centre.y + (i - (lines.length - 1) / 2) * lineHeight
    const width = measureText(line, font)
    // A little path on each side, in case the real text is wider than the estimate.
    const slack = font.size + width * 0.15
    const left = centre.x - width / 2
    runs.push({
      text: line,
      d: `M${round(left - slack)},${round(y)} L${round(left + width + slack)},${round(y)}`,
      startOffset: round(slack + width / 2)
    })
    minX = Math.min(minX, left)
    maxX = Math.max(maxX, left + width)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  })
  if (runs.length === 0) return undefined
  return {
    runs,
    dy: baselineShift(0, font.size),
    reversed: false,
    box: {
      x: round(minX - pad),
      y: round(minY - pad),
      width: round(maxX - minX + pad * 2),
      height: round(maxY - minY + pad * 2)
    }
  }
}
