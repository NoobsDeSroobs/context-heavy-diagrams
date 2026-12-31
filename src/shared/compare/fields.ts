// The fields of a node and an edge that a comparison looks at: which review colour a change to
// each one earns, and how a change reads in the hover card. Layout-only fields are listed so the
// engine says on purpose that it does not track them.

import type { DiagramEdge, DiagramNode, MetadataEntry, RiskCell } from '../diagram'
import type { IconRef } from '../icons/schema.ts'
import { ICON_SLOTS, iconName } from '../icons/names.ts'
import { fromDifference, previewTextChange } from './textPreview.ts'

// 'link' is a path or file reference (orange); 'content' is what an element says or connects to
// (yellow); 'style' is a look that carries meaning: colour, line, markers, animation, icons
// (restyled, ADR 0132); 'layout' only moves or restyles it cosmetically (not tracked, the element
// stays dimmed).
export type FieldCategory = 'link' | 'content' | 'style' | 'layout'

export type Side = 'before' | 'after'

// Names for ids that appear in a field's value, looked up in the version the value came from.
export interface DescribeContext {
  nodeLabel: (side: Side, id: string) => string
  threatName: (side: Side, id: string) => string
}

export interface FieldSpec<T> {
  name: string
  category: FieldCategory
  // The name this field has in the "changes since last save" list, when that list keeps one
  // coarser field where this one is a part of it (the style bag).
  covers?: string
  get: (el: T) => unknown
  // Lines for the hover card; absent means just "<name> changed".
  describe?: (before: unknown, after: unknown, ctx: DescribeContext) => string[]
}

const MAX_TEXT = 60

function clip(text: string): string {
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 1)}…` : text
}

function quoted(text: string): string {
  return `"${clip(text.split('\n')[0].trim())}"`
}

function show(value: unknown): string {
  if (value === undefined || value === null) return '(none)'
  return typeof value === 'string' ? quoted(value) : clip(JSON.stringify(value))
}

function change(name: string, before: unknown, after: unknown): string[] {
  if (typeof before === 'string' && typeof after === 'string') {
    // Two long values that differ late would otherwise be cut to the same words.
    const [was, now] = fromDifference(before.split('\n')[0].trim(), after.split('\n')[0].trim())
    return [`${name}: ${quoted(was)} → ${quoted(now)}`]
  }
  return [`${name}: ${show(before)} → ${show(after)}`]
}

// A label can run to several lines (a text note is all label). When the first line is the same,
// "old → new" of that line would read as no change, so show the lines that did change.
function describeLabel(before: unknown, after: unknown): string[] {
  const was = String(before ?? '')
  const now = String(after ?? '')
  if (was.split('\n')[0] !== now.split('\n')[0]) return change('label', before, after)
  return ['label, further lines:', ...previewTextChange(was, now, 4)]
}

// A path that was added, replaced or removed.
function describePath(name: string) {
  return (before: unknown, after: unknown): string[] => {
    if (before === undefined) return [`${name}: added ${show(after)}`]
    if (after === undefined) return [`${name}: removed (was ${show(before)})`]
    return change(name, before, after)
  }
}

function describeTags(before: unknown, after: unknown): string[] {
  const was = (before ?? {}) as Record<string, MetadataEntry>
  const now = (after ?? {}) as Record<string, MetadataEntry>
  const lines: string[] = []
  for (const key of Object.keys(now).sort()) {
    if (!(key in was)) lines.push(`+ ${key}: ${show(now[key].value)}`)
    else if (JSON.stringify(was[key]) !== JSON.stringify(now[key])) {
      const lock = was[key].lock !== now[key].lock ? ' (lock changed)' : ''
      lines.push(
        JSON.stringify(was[key].value) === JSON.stringify(now[key].value)
          ? `~ ${key}: lock changed`
          : `~ ${key}: ${show(was[key].value)} → ${show(now[key].value)}${lock}`
      )
    }
  }
  for (const key of Object.keys(was).sort()) {
    if (!(key in now)) lines.push(`− ${key}: ${show(was[key].value)}`)
  }
  return lines
}

function cell(c: RiskCell): string {
  return `probability ${c.probability}, consequence ${c.consequence}`
}

function describeSecurity(before: unknown, after: unknown, ctx: DescribeContext): string[] {
  const was = (before ?? {}) as Record<string, RiskCell>
  const now = (after ?? {}) as Record<string, RiskCell>
  const lines: string[] = []
  for (const id of Object.keys(now)) {
    if (!(id in was)) lines.push(`+ ${ctx.threatName('after', id)}: ${cell(now[id])}`)
    else if (JSON.stringify(was[id]) !== JSON.stringify(now[id])) {
      lines.push(`~ ${ctx.threatName('after', id)}: ${cell(was[id])} → ${cell(now[id])}`)
    }
  }
  for (const id of Object.keys(was)) {
    if (!(id in now)) lines.push(`− ${ctx.threatName('before', id)}: ${cell(was[id])}`)
  }
  return lines
}

function describeList(name: string) {
  return (before: unknown, after: unknown): string[] => {
    const was = (before ?? []) as string[]
    const now = (after ?? []) as string[]
    return [
      ...now.filter((p) => !was.includes(p)).map((p) => `${name}: added ${show(p)}`),
      ...was.filter((p) => !now.includes(p)).map((p) => `${name}: removed ${show(p)}`)
    ]
  }
}

// An id in a value, named by the version it came from; a missing id keeps its raw form.
function describeNodeRef(name: string) {
  return (before: unknown, after: unknown, ctx: DescribeContext): string[] => {
    const named = (side: Side, id: unknown): string =>
      typeof id === 'string' ? quoted(ctx.nodeLabel(side, id)) : '(none)'
    return [`${name}: ${named('before', before)} → ${named('after', after)}`]
  }
}

function count(value: unknown): number {
  return Array.isArray(value) ? value.length : 0
}

// A look field in words. Colours are shown as stored: the dark theme's form, which is
// also what the comparison looks at, so the light theme's flip never reads as a change.
function styleSpec<T extends { style?: object }>(
  key: string,
  name: string,
  absent = 'default'
): FieldSpec<T> {
  const text = (value: unknown): string =>
    value === undefined || value === null ? absent : String(value)
  return {
    name,
    category: 'style',
    covers: 'style',
    get: (el) => (el.style as Record<string, unknown> | undefined)?.[key],
    describe: (b, a) => [`${name}: ${text(b)} → ${text(a)}`]
  }
}

// The style keys that carry meaning, with the name the property panel gives them. Every other key
// of a style bag (font, text alignment, label position, routing) is cosmetic.
type StyleKey = [key: string, name: string, absent?: string]

const NODE_STYLE_KEYS: StyleKey[] = [
  ['fill', 'fill'],
  ['fillOpacity', 'fill opacity'],
  ['stroke', 'border colour'],
  ['strokeOpacity', 'border opacity'],
  ['strokeWidth', 'border width'],
  ['lineStyle', 'line style'],
  ['startMarker', 'start marker'],
  ['endMarker', 'end marker']
]

const EDGE_STYLE_KEYS: StyleKey[] = [
  ['stroke', 'colour'],
  ['strokeOpacity', 'opacity'],
  ['strokeWidth', 'width'],
  ['lineStyle', 'line style'],
  ['startMarker', 'start marker'],
  ['endMarker', 'end marker'],
  ['animation', 'animation', 'none'],
  ['animationSpeed', 'animation speed'],
  ['animationDirection', 'animation direction'],
  ['pulseDistance', 'pulse distance'],
  ['dashLength', 'dash length'],
  ['dashGap', 'dash gap']
]

// What is left of a style bag once the keys that carry meaning are taken out: the cosmetic look.
// A change here only earns the paint-brush marker.
export const COSMETIC_LOOK = 'other look'

function cosmeticLook<T extends { style?: object }>(keys: StyleKey[]): FieldSpec<T> {
  const counted = new Set(keys.map((k) => k[0]))
  return {
    name: COSMETIC_LOOK,
    category: 'layout',
    covers: 'style',
    get: (el) =>
      Object.fromEntries(Object.entries(el.style ?? {}).filter(([key]) => !counted.has(key)))
  }
}

// The style of `meant` as far as it carries meaning, with the cosmetic look of `look`.
export function withCosmeticLook(
  kind: 'node' | 'edge',
  meant: object | undefined,
  look: object | undefined
): Record<string, unknown> | undefined {
  const keys = new Set((kind === 'node' ? NODE_STYLE_KEYS : EDGE_STYLE_KEYS).map(([key]) => key))
  const merged = Object.fromEntries([
    ...Object.entries(look ?? {}).filter(([key]) => !keys.has(key)),
    ...Object.entries(meant ?? {}).filter(([key]) => keys.has(key))
  ])
  return Object.keys(merged).length > 0 ? merged : undefined
}

// An icon is a picture of what the element is, so which one sits in which corner is meaning.
function describeIcons(before: unknown, after: unknown): string[] {
  const was = (before ?? {}) as Record<string, unknown>
  const now = (after ?? {}) as Record<string, unknown>
  const lines: string[] = []
  for (const { slot, where } of ICON_SLOTS) {
    if (deepEqualJson(was[slot], now[slot])) continue
    const label = `icon, ${where}`
    if (!was[slot]) lines.push(`${label}: added ${quoted(iconName(now[slot] as IconRef))}`)
    else if (!now[slot]) {
      lines.push(`${label}: removed (was ${quoted(iconName(was[slot] as IconRef))})`)
    } else {
      const [from, to] = [was[slot], now[slot]].map((r) => quoted(iconName(r as IconRef)))
      lines.push(`${label}: ${from} → ${to}`)
    }
  }
  return lines
}

function deepEqualJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export const NODE_FIELDS: FieldSpec<DiagramNode>[] = [
  {
    name: 'type',
    category: 'content',
    get: (n) => n.type,
    describe: (b, a) => change('type', b ?? 'entity', a ?? 'entity')
  },
  { name: 'position', category: 'layout', get: (n) => n.position },
  { name: 'size', category: 'layout', get: (n) => n.size },
  { name: 'rotation', category: 'layout', get: (n) => n.rotation },
  { name: 'layer order', category: 'layout', get: (n) => n.zIndex },
  {
    name: 'connection points',
    category: 'content',
    get: (n) => n.connectionPoints,
    describe: (b, a) => [`connection points: ${count(b)} stored → ${count(a)} stored`]
  },
  {
    name: 'parent',
    category: 'content',
    get: (n) => n.parentId,
    describe: describeNodeRef('container')
  },
  { name: 'locked', category: 'layout', get: (n) => n.locked },
  // Which sets an element is in decides when it is shown, so it is a change in a review (ADR 0194).
  {
    name: 'visibility sets',
    category: 'content',
    get: (n) => n.visibilitySetIds,
    describe: describeList('visibility set')
  },
  ...NODE_STYLE_KEYS.map(([key, name, absent]) => styleSpec<DiagramNode>(key, name, absent)),
  cosmeticLook<DiagramNode>(NODE_STYLE_KEYS),
  { name: 'tags', category: 'content', get: (n) => n.metadata, describe: describeTags },
  {
    name: 'label',
    category: 'content',
    get: (n) => n.data.label,
    describe: describeLabel
  },
  // What sort of step or event a stencil is says what it means in the flow (ADR 0080).
  {
    name: 'kind',
    category: 'content',
    get: (n) => (n.type === 'stencil' ? (n.data.kind ?? 'step') : undefined),
    describe: (b, a) => change('kind', b, a)
  },
  // How an end finishes and how far it reaches changes what the flow means.
  {
    name: 'ending',
    category: 'content',
    get: (n) =>
      n.type === 'stencil' && (n.data.outcome || n.data.reach)
        ? { outcome: n.data.outcome ?? 'success', reach: n.data.reach ?? 'path' }
        : undefined,
    describe: (b, a) => change('ending', b, a)
  },
  // Whether an event starts a flow or sits in one changes what it means.
  {
    name: 'position in the flow',
    category: 'content',
    get: (n) => (n.type === 'stencil' ? n.data.flowPosition : undefined),
    describe: (b, a) => change('position in the flow', b, a)
  },
  // Where the label of a small shape or a container sits is a look, not a meaning.
  {
    name: 'label position',
    category: 'style',
    get: (n) =>
      (n.type === 'stencil' || n.type === 'container') &&
      n.data.labelPosition &&
      n.data.labelPosition !== (n.type === 'container' ? 'top' : 'below')
        ? { position: n.data.labelPosition, offset: n.data.labelOffset }
        : undefined,
    describe: (b, a) => change('label position', b, a)
  },
  { name: 'icons', category: 'style', get: (n) => n.data.icons, describe: describeIcons },
  {
    name: 'note link',
    category: 'link',
    get: (n) => n.data.notes,
    describe: describePath('Note file')
  },
  {
    name: 'linked diagram',
    category: 'link',
    get: (n) => n.data.linkedDiagram,
    describe: describePath('linked diagram')
  },
  { name: 'points', category: 'layout', get: (n) => n.data.points },
  {
    name: 'reference images',
    category: 'link',
    get: (n) => n.data.references,
    describe: describeList('reference image')
  },
  { name: 'security', category: 'content', get: (n) => n.data.security, describe: describeSecurity }
]

export const EDGE_FIELDS: FieldSpec<DiagramEdge>[] = [
  { name: 'type', category: 'layout', get: (e) => e.type },
  { name: 'source', category: 'content', get: (e) => e.source, describe: describeNodeRef('from') },
  { name: 'target', category: 'content', get: (e) => e.target, describe: describeNodeRef('to') },
  {
    name: 'source connection point',
    category: 'content',
    get: (e) => e.sourceHandle,
    describe: (b, a) => change('leaves from point', b, a)
  },
  {
    name: 'target connection point',
    category: 'content',
    get: (e) => e.targetHandle,
    describe: (b, a) => change('arrives at point', b, a)
  },
  {
    name: 'label',
    category: 'content',
    get: (e) => e.label,
    describe: describeLabel
  },
  ...EDGE_STYLE_KEYS.map(([key, name, absent]) => styleSpec<DiagramEdge>(key, name, absent)),
  cosmeticLook<DiagramEdge>(EDGE_STYLE_KEYS),
  { name: 'tags', category: 'content', get: (e) => e.metadata, describe: describeTags },
  {
    name: 'visibility sets',
    category: 'content',
    get: (e) => e.visibilitySetIds,
    describe: describeList('visibility set')
  },
  {
    name: 'direction sets',
    category: 'content',
    get: (e) => e.directionSets,
    describe: (b, a) => {
      const was = (b ?? {}) as Record<string, unknown>
      const now = (a ?? {}) as Record<string, unknown>
      const ids = new Set([...Object.keys(was), ...Object.keys(now)])
      const differing = [...ids].filter((id) => JSON.stringify(was[id]) !== JSON.stringify(now[id]))
      return [
        `direction sets: ${differing.length} reading${differing.length === 1 ? '' : 's'} changed`
      ]
    }
  },
  { name: 'points', category: 'layout', get: (e) => e.points }
]
