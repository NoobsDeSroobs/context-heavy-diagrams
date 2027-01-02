// The compare window's marks as shapes in an exported drawing: an outline and a badge around a
// changed element, a paint brush for a changed look, a recoloured line, and dimming for the rest.
// The badges' signs are drawn, not written, so they look the same in every font.

import type { Classification, CompareStatus } from '../compare/classify.ts'
import {
  COSMETIC_COLOR,
  DIM_OPACITY,
  REMOVED_OPACITY,
  REMOVED_OUTLINE_DASH,
  STATUS_COLOR
} from '../compare/marks.ts'
import { plainColor } from '../drawing/color.ts'
import type { LineLook } from '../drawing/appearance.ts'

// What to mark, by element and connection id; everything not named is unchanged.
export interface CompareMarks {
  nodes: ReadonlyMap<string, CompareStatus>
  edges: ReadonlyMap<string, CompareStatus>
  // Elements whose cosmetic look changed (font, text alignment), whatever else did.
  cosmeticNodes: ReadonlySet<string>
  // How strongly the unchanged is dimmed.
  dimOpacity: number
}

// The marks of a comparison, for the drawing of its merged diagram (`classification.view`).
export function compareMarksOf(c: Classification): CompareMarks {
  return {
    nodes: new Map([...c.nodes].map(([id, change]) => [id, change.status])),
    edges: new Map([...c.edges].map(([id, change]) => [id, change.status])),
    cosmeticNodes: c.restyledNodes,
    // The Isolate preference's default, which the compare window dims by.
    dimOpacity: DIM_OPACITY
  }
}

// The class and opacity of an element's or a connection's group.
export function markedGroup(
  status: CompareStatus | undefined,
  dimOpacity: number
): { className: string; opacity: string } {
  const value = status === undefined ? dimOpacity : status === 'removed' ? REMOVED_OPACITY : 1
  return {
    className: ` chd-cmp chd-cmp-${status ?? 'unchanged'}`,
    opacity: value < 1 ? ` opacity="${value}"` : ''
  }
}

const n = (value: number): string => String(Math.round(value * 100) / 100)

function sign(status: CompareStatus, x: number, y: number): string {
  const stroke = 'fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"'
  switch (status) {
    case 'added':
      return `<path d="M${n(x - 5)} ${n(y)}H${n(x + 5)}M${n(x)} ${n(y - 5)}V${n(y + 5)}" ${stroke}/>`
    case 'removed':
      return `<path d="M${n(x - 5)} ${n(y)}H${n(x + 5)}" ${stroke}/>`
    case 'content':
      return `<path d="M${n(x - 5.5)} ${n(y + 1.5)}c2 -4 4 -4 5.5 -1.5s3.5 2.5 5.5 -1.5" ${stroke}/>`
    case 'restyled':
      return (
        `<circle cx="${n(x)}" cy="${n(y)}" r="5.5" ${stroke}/>` +
        `<path d="M${n(x)} ${n(y - 5.5)}a5.5 5.5 0 0 0 0 11z" fill="#000"/>`
      )
    case 'links':
      // Two links of a chain.
      return (
        `<g transform="rotate(-45 ${n(x)} ${n(y)})" fill="none" stroke="#000" stroke-width="1.6">` +
        `<rect x="${n(x - 7)}" y="${n(y - 2.75)}" width="8.5" height="5.5" rx="2.75"/>` +
        `<rect x="${n(x - 1.5)}" y="${n(y - 2.75)}" width="8.5" height="5.5" rx="2.75"/></g>`
      )
  }
}

// The paint brush of compare.css, 14 px in a 22 px disc on the element's top left corner.
function brush(x: number, y: number): string {
  return (
    `<g class="chd-cmp-brush"><circle cx="${n(x)}" cy="${n(y)}" r="11" fill="${COSMETIC_COLOR}"/>` +
    `<g transform="translate(${n(x - 7)} ${n(y - 7)}) scale(0.5833)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
    '<path d="M3 21v-4a4 4 0 1 1 4 4h-4"/><path d="M21 3a16 16 0 0 0 -12.8 10.2"/>' +
    '<path d="M21 3a16 16 0 0 1 -10.2 12.8"/><path d="M10.6 9a9 9 0 0 1 4.4 4.4"/></g></g>'
  )
}

// The room the marks take beyond an element's box.
export const MARK_REACH = 14

// The marks around an element's box: a 3 px outline 3 px off it, the badge on the top right corner
// and the brush on the top left.
export function nodeMarks(
  status: CompareStatus | undefined,
  box: { x: number; y: number; width: number; height: number },
  cosmetic: boolean
): string {
  const { x, y, width, height } = box
  let out = ''
  if (status) {
    const color = STATUS_COLOR[status]
    const bx = x + width + 2
    const by = y - 2
    const dash = status === 'removed' ? ` stroke-dasharray="${REMOVED_OUTLINE_DASH}"` : ''
    out +=
      `<rect class="chd-cmp-outline" x="${n(x - 4.5)}" y="${n(y - 4.5)}" width="${n(width + 9)}" height="${n(height + 9)}" rx="9" fill="none" stroke="${color}" stroke-width="3"${dash}/>` +
      `<circle cx="${n(bx)}" cy="${n(by)}" r="10" fill="${color}"/>` +
      sign(status, bx, by)
  }
  if (cosmetic) out += brush(x - 1, y - 1)
  return out
}

// A changed connection takes its status colour and thickens. A restyled one keeps its own look,
// which is the change, and gets a glow instead (restyleGlow).
export function markedLine(look: LineLook, status: CompareStatus | undefined): LineLook {
  if (!status || status === 'restyled') return look
  return {
    ...look,
    stroke: plainColor(STATUS_COLOR[status]),
    strokeWidth: 4,
    dasharray: status === 'removed' ? '6 4' : look.dasharray
  }
}

export function restyleGlow(d: string, strokeWidth: number): string {
  return `<path class="chd-cmp-glow" d="${d}" fill="none" stroke="${STATUS_COLOR.restyled}" stroke-opacity="0.45" stroke-width="${n(strokeWidth + 8)}" stroke-linecap="round"/>`
}
