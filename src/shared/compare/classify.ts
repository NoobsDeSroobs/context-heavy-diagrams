// Compares two versions of a diagram for review: puts every node and edge in one of the review
// colours, says what changed in words, lists the diagram-level changes the canvas cannot colour,
// and builds the diagram the compare window draws (the later version, a ghost of each removed
// element, every edge drawable). No I/O; the caller supplies both versions.

import type { DiagramEdge, DiagramFile, DiagramNode } from '../diagram'
import { deepEqual } from './equal.ts'
import { diffCollections, type CollectionChange } from './collections.ts'
import { makeEdgesDrawable } from './drawable.ts'
import {
  COSMETIC_LOOK,
  EDGE_FIELDS,
  NODE_FIELDS,
  type DescribeContext,
  type FieldSpec,
  type Side
} from './fields.ts'

// green / red / orange (a link or a Note) / yellow (what the element says or connects to) / fuchsia
// (only its look changed: colour, line, markers, animation, icons)
export type CompareStatus = 'added' | 'removed' | 'links' | 'content' | 'restyled'

export interface FieldChange {
  field: string
  // Which colour this field alone would earn; an element takes the strongest of its fields.
  category: 'link' | 'content' | 'style'
  // What changed, as lines for the hover card.
  lines: string[]
  before: unknown
  after: unknown
}

export interface ElementChange {
  status: CompareStatus
  fields: FieldChange[]
  // A change to a security assessment: reviewed first.
  security: boolean
}

export type ElementKind = 'node' | 'edge'

// How a review item is told apart in the window's state: nodes and edges may share an id.
export function reviewKey(item: { kind: ElementKind; id: string }): string {
  return `${item.kind}:${item.id}`
}

export interface ReviewItem {
  kind: ElementKind
  id: string
  label: string
  change: ElementChange
  // A connection's two ends.
  source?: string
  target?: string
  // On an added or removed element: the connections that went with it. One decision, not several.
  connections?: ReviewItem[]
}

// Every item, the grouped connections included, in list order.
export function flattenReview(items: ReviewItem[]): ReviewItem[] {
  return items.flatMap((item) => [item, ...(item.connections ?? [])])
}

// A connection added or removed together with an element it touches is that element's
// consequence: ten connections around one deleted element mean the element was not wanted, not
// that ten connections were. They are listed under the element. A connection whose ends both
// survive, or that changed rather than came or went, is a decision of its own.
function groupConnections(items: ReviewItem[]): ReviewItem[] {
  const owners = new Map<string, ReviewItem>()
  for (const item of items) {
    const { status } = item.change
    if (item.kind === 'node' && (status === 'added' || status === 'removed')) {
      owners.set(item.id, { ...item, connections: [] })
    }
  }
  const top: ReviewItem[] = []
  for (const item of items) {
    if (item.kind === 'node') {
      top.push(owners.get(item.id) ?? item)
      continue
    }
    const { status } = item.change
    const owner = [item.source, item.target]
      .map((end) => (end === undefined ? undefined : owners.get(end)))
      .find((candidate) => candidate !== undefined && candidate.change.status === status)
    if ((status === 'added' || status === 'removed') && owner) owner.connections?.push(item)
    else top.push(item)
  }
  return top
}

// What happened to an element's Note, which only the caller can read.
export type NotesContentChange = 'changed' | 'added' | 'removed'

export interface NotesContent {
  state: NotesContentChange
  // A few lines of what changed, for the hover card (textPreview.ts).
  preview: string[]
}

export interface ElementCount {
  nodes: number
  edges: number
}

// "1 element, 4 connections"; "0" when there are none.
export function describeCount(count: ElementCount): string {
  const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`
  const parts = [
    count.nodes > 0 && plural(count.nodes, 'element', 'elements'),
    count.edges > 0 && plural(count.edges, 'connection', 'connections')
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : '0'
}

export interface CompareOptions {
  notesContent?: ReadonlyMap<string, NotesContent>
}

export interface Classification {
  nodes: Map<string, ElementChange>
  edges: Map<string, ElementChange>
  // Every change worth a decision, most important first: security, links, content, restyled,
  // removed, added. A connection that came or went with an element sits under that element
  // (`connections`); `flattenReview` lists them all.
  review: ReviewItem[]
  // Per colour, elements and connections apart: deleting one entity also removes its edges, and
  // "5 removed" would read as five things gone.
  counts: Record<CompareStatus, ElementCount>
  // Elements present in both versions whose cosmetic look changed (font, text alignment, label
  // position, routing), whatever else changed. Not a colour: the window marks them with a paint
  // brush, if asked to. A look that carries meaning is the 'restyled' colour instead.
  restyledNodes: Set<string>
  restyledEdges: Set<string>
  // Present in both versions and different only in what is not reviewed: where it is, how big,
  // how it is turned or stacked, or its cosmetic look.
  layoutOnly: ElementCount
  diagramLevel: CollectionChange[]
  // The later version plus the removed elements in their old state, exactly as the files say.
  merged: DiagramFile
  // `merged` with every edge made drawable, for the window.
  view: DiagramFile
  // Edges whose connection point was missing and was moved in `view`.
  repairedEdges: Set<string>
  // Edges whose end node does not exist: cannot be drawn.
  danglingEdges: string[]
}

function firstLine(text: string): string {
  return text.split('\n')[0].trim()
}

function contextFor(base: DiagramFile, next: DiagramFile): DescribeContext {
  const nodes = {
    before: new Map(base.nodes.map((n) => [n.id, n.data.label])),
    after: new Map(next.nodes.map((n) => [n.id, n.data.label]))
  }
  const threats = {
    before: new Map((base.security?.threats ?? []).map((t) => [t.id, t.name])),
    after: new Map((next.security?.threats ?? []).map((t) => [t.id, t.name]))
  }
  return {
    nodeLabel: (side: Side, id) => firstLine(nodes[side].get(id) ?? '') || id,
    threatName: (side: Side, id) => threats[side].get(id) ?? id
  }
}

function fieldChanges<T>(
  specs: FieldSpec<T>[],
  before: T,
  after: T,
  ctx: DescribeContext
): FieldChange[] {
  const changes: FieldChange[] = []
  for (const spec of specs) {
    if (spec.category === 'layout') continue
    const was = spec.get(before)
    const now = spec.get(after)
    if (deepEqual(was, now)) continue
    const lines = spec.describe?.(was, now, ctx) ?? []
    changes.push({
      field: spec.name,
      category: spec.category,
      lines: lines.length > 0 ? lines : [`${spec.name} changed`],
      before: was,
      after: now
    })
  }
  return changes
}

const FIELD_STRENGTH = { link: 0, content: 1, style: 2 }

// An element takes the strongest colour of its fields and lists all of them, strongest first, so
// a restyle together with a rename reads as the rename with the restyle after it.
function statusOf(fields: FieldChange[]): ElementChange | null {
  if (fields.length === 0) return null
  const sorted = [...fields].sort((a, b) => FIELD_STRENGTH[a.category] - FIELD_STRENGTH[b.category])
  const status = { link: 'links', content: 'content', style: 'restyled' } as const
  return {
    status: status[sorted[0].category],
    fields: sorted,
    security: sorted.some((f) => f.field === 'security')
  }
}

function classifyElements<T extends { id: string }>(
  base: T[],
  next: T[],
  specs: FieldSpec<T>[],
  ctx: DescribeContext,
  extra?: (id: string) => FieldChange | undefined
): { changes: Map<string, ElementChange>; removed: T[] } {
  const changes = new Map<string, ElementChange>()
  const baseById = new Map(base.map((el) => [el.id, el]))
  const nextIds = new Set(next.map((el) => el.id))
  for (const el of next) {
    const prior = baseById.get(el.id)
    if (!prior) {
      changes.set(el.id, { status: 'added', fields: [], security: false })
      continue
    }
    const fields = fieldChanges(specs, prior, el, ctx)
    const more = extra?.(el.id)
    if (more) fields.push(more)
    const change = statusOf(fields)
    if (change) changes.set(el.id, change)
  }
  const removed = base.filter((el) => !nextIds.has(el.id))
  for (const el of removed) changes.set(el.id, { status: 'removed', fields: [], security: false })
  return { changes, removed }
}

// Elements whose cosmetic look changed. Position, size and the rest stay untracked.
function cosmeticallyRestyled<T extends { id: string }>(
  base: T[],
  next: T[],
  specs: FieldSpec<T>[]
): Set<string> {
  const looks = specs.filter((s) => s.name === COSMETIC_LOOK)
  const baseById = new Map(base.map((el) => [el.id, el]))
  const ids = new Set<string>()
  for (const el of next) {
    const prior = baseById.get(el.id)
    if (prior && looks.some((s) => !deepEqual(s.get(prior), s.get(el)))) ids.add(el.id)
  }
  return ids
}

function movedOnly<T extends { id: string }>(
  base: T[],
  next: T[],
  specs: FieldSpec<T>[],
  changes: Map<string, ElementChange>
): number {
  const layout = specs.filter((s) => s.category === 'layout')
  const baseById = new Map(base.map((el) => [el.id, el]))
  return next.filter((el) => {
    const prior = baseById.get(el.id)
    if (!prior || changes.has(el.id)) return false
    return layout.some((spec) => {
      const was = spec.get(prior)
      // A file may leave the stacking order out, which opening it then fills in.
      if (spec.name === 'layer order' && was === undefined) return false
      return !deepEqual(was, spec.get(el))
    })
  }).length
}

function rank(change: ElementChange): number {
  if (change.security) return 0
  return { links: 1, content: 2, restyled: 3, removed: 4, added: 5 }[change.status]
}

function nodeLabel(n: DiagramNode): string {
  return firstLine(n.data.label) || '(unlabeled)'
}

export function classifyDiagrams(
  base: DiagramFile,
  next: DiagramFile,
  options: CompareOptions = {}
): Classification {
  const ctx = contextFor(base, next)
  const notesField = (id: string): FieldChange | undefined => {
    const content = options.notesContent?.get(id)
    if (!content) return undefined
    return {
      field: 'Note file content',
      category: 'link',
      lines: [
        `Note file: ${content.state === 'changed' ? 'content changed' : content.state}`,
        ...content.preview
      ],
      before: undefined,
      after: undefined
    }
  }
  const nodes = classifyElements<DiagramNode>(base.nodes, next.nodes, NODE_FIELDS, ctx, notesField)
  const edges = classifyElements<DiagramEdge>(base.edges, next.edges, EDGE_FIELDS, ctx)

  const merged: DiagramFile = {
    ...next,
    nodes: [...next.nodes, ...nodes.removed],
    edges: [...next.edges, ...edges.removed]
  }
  const drawable = makeEdgesDrawable(merged)

  const labels = new Map(merged.nodes.map((n) => [n.id, nodeLabel(n)]))
  const edgeLabel = (e: DiagramEdge): string =>
    e.label?.trim() || `${labels.get(e.source) ?? e.source} → ${labels.get(e.target) ?? e.target}`
  const changed: ReviewItem[] = [
    ...merged.nodes.flatMap((n) => {
      const change = nodes.changes.get(n.id)
      return change ? [{ kind: 'node' as const, id: n.id, label: nodeLabel(n), change }] : []
    }),
    ...merged.edges.flatMap((e) => {
      const change = edges.changes.get(e.id)
      return change
        ? [
            {
              kind: 'edge' as const,
              id: e.id,
              label: edgeLabel(e),
              change,
              source: e.source,
              target: e.target
            }
          ]
        : []
    })
  ].sort((a, b) => rank(a.change) - rank(b.change))
  const review = groupConnections(changed)

  const empty = (): ElementCount => ({ nodes: 0, edges: 0 })
  const counts: Record<CompareStatus, ElementCount> = {
    added: empty(),
    removed: empty(),
    links: empty(),
    content: empty(),
    restyled: empty()
  }
  for (const item of changed) {
    counts[item.change.status][item.kind === 'node' ? 'nodes' : 'edges'] += 1
  }

  return {
    nodes: nodes.changes,
    edges: edges.changes,
    review,
    counts,
    restyledNodes: cosmeticallyRestyled(base.nodes, next.nodes, NODE_FIELDS),
    restyledEdges: cosmeticallyRestyled(base.edges, next.edges, EDGE_FIELDS),
    layoutOnly: {
      nodes: movedOnly(base.nodes, next.nodes, NODE_FIELDS, nodes.changes),
      edges: movedOnly(base.edges, next.edges, EDGE_FIELDS, edges.changes)
    },
    diagramLevel: diffCollections(base, next),
    merged,
    view: drawable.diagram,
    repairedEdges: drawable.repaired,
    danglingEdges: drawable.dangling
  }
}
