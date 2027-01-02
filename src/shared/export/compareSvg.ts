import {
  describeCount,
  flattenReview,
  reviewKey,
  type Classification,
  type ReviewItem
} from '../compare/classify.ts'
import {
  changeLines,
  diagramLevelNotices,
  kindName,
  STATUS_LABEL,
  withItNote
} from '../compare/format.ts'
import { matchedKeys } from '../compare/match.ts'
import { COSMETIC_COLOR, STATUS_COLOR, STATUS_ORDER } from '../compare/marks.ts'
import type { Compared } from '../compare/report.ts'
import type { PortalMarkKind } from '../portals/portals.ts'
import type { Theme } from '../styling/theme.ts'
import { DEFAULT_FONT_FAMILY, PAGE_TOKENS } from '../drawing/appearance.ts'
import { paintColor } from '../drawing/color.ts'
import { compareMarksOf } from './compareMarks.ts'
import { SVG_MARK_ATTRIBUTE } from './exportMark.ts'
import { escapeXml, renderDiagramSvg, type IconAsset } from './renderDiagram.ts'
import { measureText, wrapText, type FontSpec } from '../drawing/textLayout.ts'

// A comparison of two versions of a diagram as one still picture: what the compare window shows,
// without its buttons (ADR 0201). The legend and the notices on top, the marked drawing on the left
// and the list of changes on the right. A picture cannot scroll or hover, so the list names every
// change, and the lines under the names take only the room beside the drawing.
// The drawing is the shared SVG renderer's with the window's marks and the words are the shared
// review's (ADR 0138). Pure and deterministic.

export interface CompareSvgOptions {
  theme: Theme
  // Icons by iconKey, of the merged diagram (`compared.classification.view`).
  icons: Map<string, IconAsset>
  // What is compared. The caller leaves folders out: the picture gets shared.
  heading: string
  edgeStraightSegmentLength: number
  portalMark?: PortalMarkKind
}

const PAD = 24
const GAP = 16
const LIST_WIDTH = 400
const MIN_WIDTH = 900
const ROW_LEFT = 30
const ROW_RIGHT = 14
const LINE = 17
// The list's header, a row's name with the space above it, and the room under the last row.
const LIST_HEAD = 36
const ROW_HEAD = 25
const LIST_FOOT = 12
// A small drawing still leaves the list this much height.
const LIST_MIN_HEIGHT = 600
const HEX = /#[0-9a-fA-F]{6}\b/g
// The width estimate is for the fonts an SVG viewer has; the PNG's bundled font is wider, so text
// wraps this much early.
const FIT = 0.9

const BODY: FontSpec = { size: 12, weight: 'normal' }
const BOLD: FontSpec = { size: 12, weight: 'bold' }

const n = (value: number): string => String(Math.round(value * 100) / 100)

interface TextLook {
  size?: number
  fill: string
  opacity?: number
  bold?: boolean
  anchor?: 'end'
}

// `markup` is already escaped.
function textElement(x: number, y: number, markup: string, look: TextLook): string {
  const { size = 12, fill, opacity, bold, anchor } = look
  return (
    `<text x="${n(x)}" y="${n(y)}" font-size="${size}" fill="${fill}"` +
    (opacity === undefined ? '' : ` fill-opacity="${opacity}"`) +
    (bold ? ' font-weight="bold"' : '') +
    (anchor ? ` text-anchor="${anchor}"` : '') +
    `>${markup}</text>`
  )
}

function wrap(text: string, width: number, font: FontSpec = BODY): string[] {
  return wrapText(text, width * FIT, font)
}

// One line, cut with an ellipsis, as the list cuts a long label.
function cut(text: string, width: number, font: FontSpec): string {
  if (measureText(text, font) <= width * FIT) return text
  const chars = [...text]
  while (chars.length > 0 && measureText(`${chars.join('')}…`, font) > width * FIT) chars.pop()
  return `${chars.join('')}…`
}

interface Palette {
  background: string
  soft: string
  border: string
  text: string
}

// A square in the colour before each hex colour of a changed line, drawn as this theme draws it, as
// the list's chips are. The no-break space keeps the two on one line.
const withChips = (line: string): string => line.replace(HEX, '■\u00a0$&')

function lineMarkup(line: string, theme: Theme, palette: Palette): string {
  return escapeXml(line).replace(
    /■\u00a0(#[0-9a-fA-F]{6})/g,
    (_, hex: string) =>
      `<tspan fill="${escapeXml(paintColor(hex, theme).color)}" stroke="${palette.text}" stroke-width="0.5">■</tspan>\u00a0${hex}`
  )
}

interface Block {
  svg: string
  height: number
}

// The window's legend: the five statuses with their counts, then what is dimmed.
function legendBlock(c: Classification, palette: Palette, width: number): Block {
  const items: { label: string; swatch: (x: number, y: number) => string }[] = STATUS_ORDER.map(
    (status) => ({
      label: `${STATUS_LABEL[status]} (${describeCount(c.counts[status])})`,
      swatch: (x, y) =>
        status === 'removed'
          ? `<rect x="${n(x + 1)}" y="${n(y + 1)}" width="12" height="12" rx="3" fill="none" stroke="${STATUS_COLOR[status]}" stroke-width="2" stroke-dasharray="4 2"/>`
          : `<rect x="${n(x)}" y="${n(y)}" width="14" height="14" rx="3" fill="${STATUS_COLOR[status]}"/>`
    })
  )
  items.push({
    label: 'Unchanged or only moved',
    swatch: (x, y) =>
      `<rect x="${n(x)}" y="${n(y)}" width="14" height="14" rx="3" fill="${palette.text}" fill-opacity="0.25"/>`
  })
  if (c.restyledNodes.size > 0) {
    items.push({
      label: `Cosmetic look changed (${c.restyledNodes.size})`,
      swatch: (x, y) => `<circle cx="${n(x + 7)}" cy="${n(y + 7)}" r="7" fill="${COSMETIC_COLOR}"/>`
    })
  }
  let svg = ''
  let x = 0
  let y = 0
  for (const item of items) {
    const w = 20 + measureText(item.label, BODY)
    if (x > 0 && x + w > width) {
      x = 0
      y += 22
    }
    svg += item.swatch(x, y)
    svg += textElement(x + 20, y + 11, escapeXml(item.label), { fill: palette.text })
    x += w + 16
  }
  return { svg, height: y + 14 }
}

// A tinted box of sentences, as the window's banners are.
function banner(
  paragraphs: { text: string; bold?: boolean }[],
  tint: string,
  theme: Theme,
  palette: Palette,
  width: number
): Block {
  let svg = ''
  let y = 6
  for (const { text, bold } of paragraphs) {
    const font = bold ? BOLD : BODY
    for (const line of wrap(withChips(text), width - 20, font)) {
      y += LINE
      svg += textElement(10, y - 4, lineMarkup(line, theme, palette), { fill: palette.text, bold })
    }
  }
  const height = y + 6
  return {
    svg: `<rect width="${n(width)}" height="${n(height)}" rx="4" fill="${tint}" fill-opacity="0.18"/>${svg}`,
    height
  }
}

function churnSentences(compared: Compared): { text: string; tint: string } | null {
  const { matches } = compared
  if (matches) {
    return {
      tint: STATUS_COLOR.added,
      text:
        `Matched ${matches.nodes.size} elements and ${matches.edges.size} connections by name and place. This is a guess: check the ones marked as matched.` +
        (matches.fuzzySkipped
          ? ' The diagram is large, so the similarity pass was cut short and only closer matches were paired.'
          : '')
    }
  }
  if (!compared.churnSuspected) return null
  return {
    tint: STATUS_COLOR.content,
    text: `Many elements look replaced, not edited. ${compared.churnTwins} of ${compared.churnRemoved} removed elements have an added element with the same name and type, so the ids probably changed. Make the picture again with matching on to pair them.`
  }
}

// The lines under a row, in the pieces that belong together: an old note line with its new one, and
// the two halves of a value change too long for one line, so that the new value is not cut away.
function pieces(lines: string[], width: number): string[][] {
  const found: string[][] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.startsWith('− ') && lines[i + 1]?.startsWith('+ ')) {
      found.push([line, lines[++i]])
      continue
    }
    const arrow = /^[−+] /.test(line) ? -1 : line.indexOf(' → ')
    const long = measureText(withChips(line), BODY) > width * FIT
    found.push(arrow > 0 && long ? [line.slice(0, arrow), line.slice(arrow + 1)] : [line])
  }
  return found
}

interface Row {
  item: ReviewItem
  under: string[][]
  shown: number
}

// The lines a row takes under its name with `count` of its pieces shown: theirs, and one saying
// that there are more.
function linesTaken(row: Row, count: number): number {
  const more = count > 0 && count < row.under.length ? 1 : 0
  return row.under.slice(0, count).flat().length + more
}

// The room left under the names goes one piece per row at a time, so one long note cannot take it
// all. The names have their room already: the list grows before it drops one.
function shareRoom(rows: Row[], room: number): void {
  let free = room - LIST_HEAD - LIST_FOOT - rows.length * ROW_HEAD
  const most = Math.max(0, ...rows.map((row) => row.under.length))
  for (let count = 1; count <= most; count++) {
    for (const row of rows) {
      if (row.shown !== count - 1 || count > row.under.length) continue
      const cost = (linesTaken(row, count) - linesTaken(row, count - 1)) * LINE
      if (cost > free) continue
      row.shown = count
      free -= cost
    }
  }
}

function listBlock(compared: Compared, theme: Theme, palette: Palette, room: number): Block {
  const c = compared.classification
  const matched = matchedKeys(compared.matches)
  const everything = flattenReview(c.review)
  const elements = everything.filter((i) => i.kind === 'node').length
  const textWidth = LIST_WIDTH - ROW_LEFT - ROW_RIGHT
  const muted = { fill: palette.text, opacity: 0.65 }

  let svg = textElement(14, 24, 'Changes', { fill: palette.text, size: 14, bold: true })
  svg += textElement(
    LIST_WIDTH - ROW_RIGHT,
    24,
    describeCount({ nodes: elements, edges: everything.length - elements }),
    { ...muted, anchor: 'end' }
  )
  let y = LIST_HEAD

  // Never wrapped: more changed lines say more than the whole of a few.
  const oneLine = (text: string): void => {
    y += LINE
    const fitted = cut(withChips(text), textWidth, BODY)
    svg += textElement(ROW_LEFT, y, lineMarkup(fitted, theme, palette), muted)
  }

  const row = ({ item, under, shown }: Row): void => {
    svg += `<line x1="0" x2="${LIST_WIDTH}" y1="${n(y + 7)}" y2="${n(y + 7)}" stroke="${palette.border}"/>`
    y += ROW_HEAD
    svg += `<circle cx="18" cy="${n(y - 4)}" r="5" fill="${STATUS_COLOR[item.change.status]}"/>`
    const kind = kindName(item).toUpperCase()
    svg += textElement(ROW_LEFT, y, kind, { ...muted, size: 10 })
    let x = ROW_LEFT + measureText(kind, { size: 10, weight: 'normal' }) + 6
    if (item.change.security) {
      const badge = measureText('SECURITY', { size: 10, weight: 'normal' }) + 10
      svg += `<rect x="${n(x)}" y="${n(y - 10)}" width="${n(badge)}" height="13" rx="3" fill="${STATUS_COLOR.removed}"/>`
      svg += textElement(x + 5, y, 'SECURITY', { fill: '#ffffff', size: 10 })
      x += badge + 6
    }
    const label = cut(item.label.replace(/\s+/g, ' '), LIST_WIDTH - x - ROW_RIGHT, BOLD)
    svg += textElement(x, y, escapeXml(label), { fill: palette.text, bold: true })
    for (const line of under.slice(0, shown).flat()) oneLine(line)
    if (shown > 0 && shown < under.length) oneLine('… more not shown')
  }

  if (c.review.length === 0) {
    y += 10
    oneLine('No element or connection changed.')
  } else {
    const rows = c.review.map((item): Row => {
      const lines = [
        ...changeLines(item),
        ...(matched.has(reviewKey(item)) ? ['matched by name and place (a guess)'] : []),
        ...(item.connections && item.connections.length > 0 ? [withItNote(item)] : [])
      ]
      return { item, under: pieces(lines, textWidth), shown: 0 }
    })
    shareRoom(rows, room)
    rows.forEach(row)
  }
  const height = y + LIST_FOOT
  return {
    svg: `<rect width="${LIST_WIDTH}" height="${n(height)}" rx="6" fill="${palette.soft}" stroke="${palette.border}"/>${svg}`,
    height
  }
}

export function renderCompareSvg(compared: Compared, options: CompareSvgOptions): string {
  const c = compared.classification
  const theme = options.theme
  const tokens = PAGE_TOKENS[theme]
  const palette: Palette = {
    background: tokens.background,
    soft: tokens.soft,
    border: tokens.border,
    text: tokens.text.color
  }

  const drawing = renderDiagramSvg(c.view, {
    theme,
    paddingPx: PAD,
    background: 'transparent',
    edgeStraightSegmentLength: options.edgeStraightSegmentLength,
    icons: options.icons,
    portalMark: options.portalMark,
    compare: compareMarksOf(c)
  })
  const size = drawing.match(/ width="(\d+)" height="(\d+)"/) as RegExpMatchArray
  const drawingWidth = Number(size[1])
  const drawingHeight = Number(size[2])

  const width = Math.max(MIN_WIDTH, PAD + drawingWidth + GAP + LIST_WIDTH + PAD)
  const inner = width - PAD * 2
  let body = ''
  let y = PAD
  const place = (block: Block, gap: number): void => {
    body += `<g transform="translate(${PAD} ${n(y)})">${block.svg}</g>`
    y += block.height + gap
  }

  for (const line of wrap(options.heading, inner, { size: 17, weight: 'bold' })) {
    body += textElement(PAD, y + 13, escapeXml(line), { fill: palette.text, size: 17, bold: true })
    y += 24
  }
  y += 6
  place(legendBlock(c, palette, inner), 12)
  const churn = churnSentences(compared)
  if (churn) place(banner([{ text: churn.text }], churn.tint, theme, palette, inner), 8)
  const notices = diagramLevelNotices(c)
  if (notices.length > 0) {
    const paragraphs = [
      { text: 'Diagram-level changes', bold: true },
      ...notices.map((text) => ({ text }))
    ]
    place(banner(paragraphs, STATUS_COLOR.links, theme, palette, inner), 8)
  }
  y += 4

  // The drawing keeps its own coordinates, centred in the room left of the list.
  const room = inner - GAP - LIST_WIDTH
  const list = listBlock(compared, theme, palette, Math.max(drawingHeight, LIST_MIN_HEIGHT))
  const mainHeight = Math.max(drawingHeight, list.height)
  body += `<rect x="${PAD}" y="${n(y)}" width="${n(room)}" height="${n(mainHeight)}" rx="6" fill="none" stroke="${palette.border}"/>`
  body += drawing.replace('<svg ', `<svg x="${n(PAD + (room - drawingWidth) / 2)}" y="${n(y)}" `)
  body += `<g transform="translate(${n(width - PAD - LIST_WIDTH)} ${n(y)})">${list.svg}</g>`
  const height = Math.ceil(y + mainHeight + PAD)

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" ${SVG_MARK_ATTRIBUTE} width="${n(width)}" height="${height}" viewBox="0 0 ${n(width)} ${height}" font-family="${escapeXml(DEFAULT_FONT_FAMILY)}">` +
    `<title>${escapeXml(options.heading)}</title>` +
    `<rect width="100%" height="100%" fill="${palette.background}"/>` +
    body +
    '</svg>\n'
  )
}
