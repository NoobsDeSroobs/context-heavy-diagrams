import type { Edge, Node } from '@xyflow/react'
import type { DiagramState, NoteStep } from '../canvas/diagramStore'
import { sameValue, type DiagramField } from '../canvas/savedState'

// A few words for what a step did, read from the two versions on either side of it, so that no
// action has to name itself.

type Item = Node | Edge

// A new field of the diagram fails the type check until it has words here.
const FIELD_WORDS: Record<Exclude<DiagramField, 'nodes' | 'edges'>, string> = {
  metadata: 'diagram tags',
  requiredTags: 'required tags',
  highlights: 'highlights',
  legend: 'the legend',
  gravityPresets: 'line bend presets',
  maxConnectionPointsPerSide: 'the connection point limit',
  fontFamily: 'the font',
  edgeLabelBackground: 'the label background',
  edgeDirectionSets: 'edge direction sets',
  activeEdgeDirectionSetId: 'the direction shown',
  defaultEdgeDirectionSetId: 'the direction it opens with',
  security: 'the security matrix',
  visibilitySets: 'visibility sets',
  stories: 'stories'
}

const LABEL_LENGTH = 30

const isEdge = (item: Item): item is Edge => 'source' in item

const labelOf = (item: Item): string => {
  const raw: unknown = isEdge(item) ? item.data?.label : item.data.label
  const line = typeof raw === 'string' ? raw.trim().split('\n')[0] : ''
  return line.length > LABEL_LENGTH ? `${line.slice(0, LABEL_LENGTH - 1)}…` : line
}

const kindOf = (item: Item): string => {
  if (isEdge(item)) return 'connection'
  if (item.type === 'stencil') return 'behaviour'
  return item.type ?? 'element'
}

const nameOf = (item: Item): string => {
  const label = labelOf(item)
  return label ? `“${label}”` : `${kindOf(item) === 'entity' ? 'an' : 'a'} ${kindOf(item)}`
}

const subject = (items: Item[]): string => {
  if (items.length === 1) return nameOf(items[0])
  const edges = items.filter(isEdge).length
  if (edges === items.length) return `${edges} connections`
  if (edges === 0) return `${items.length} elements`
  return `${items.length} items`
}

// What differs between the two forms of one element or connection, as the verb for it.
function verbsOf(was: Item, now: Item): string[] {
  const verbs: string[] = []
  const data = (item: Item): Record<string, unknown> => item.data ?? {}
  const differs = (key: string): boolean => !sameValue(data(was)[key], data(now)[key])

  if (isEdge(was) && isEdge(now)) {
    if (
      was.source !== now.source ||
      was.target !== now.target ||
      (was.sourceHandle ?? null) !== (now.sourceHandle ?? null) ||
      (was.targetHandle ?? null) !== (now.targetHandle ?? null)
    ) {
      verbs.push('Reconnected')
    }
    if (differs('points')) verbs.push('Rerouted')
  } else if (!isEdge(was) && !isEdge(now)) {
    const resized = was.width !== now.width || was.height !== now.height
    if (resized) verbs.push('Resized')
    // Resizing from the top or the left moves too, and is still a resize.
    else if (
      was.parentId !== now.parentId ||
      was.position.x !== now.position.x ||
      was.position.y !== now.position.y
    ) {
      verbs.push('Moved')
    }
    if (differs('rotation')) verbs.push('Rotated')
    if (differs('points')) verbs.push('Reshaped')
  }
  if (differs('style')) verbs.push('Restyled')
  if (differs('metadata')) verbs.push('Retagged')

  const named = ['label', 'style', 'metadata', 'points', 'rotation']
  const keys = new Set([...Object.keys(data(was)), ...Object.keys(data(now))])
  const other = [...keys].some((key) => !named.includes(key) && differs(key))
  if (other || (verbs.length === 0 && !differs('label'))) verbs.push('Changed')
  return verbs
}

interface Difference {
  added: Item[]
  removed: Item[]
  changed: [Item, Item][]
}

function difference(before: Item[], after: Item[], into: Difference): void {
  const gone = new Map(before.map((item) => [item.id, item]))
  for (const item of after) {
    const was = gone.get(item.id)
    gone.delete(item.id)
    if (!was) into.added.push(item)
    else if (was !== item && !sameItem(was, item)) into.changed.push([was, item])
  }
  into.removed.push(...gone.values())
}

// Selection, measurements and the like are no difference.
function sameItem(a: Item, b: Item): boolean {
  if (!sameValue(a.data ?? {}, b.data ?? {}) || a.type !== b.type) return false
  if (isEdge(a) || isEdge(b)) {
    const [x, y] = [a as Edge, b as Edge]
    return (
      x.source === y.source &&
      x.target === y.target &&
      (x.sourceHandle ?? null) === (y.sourceHandle ?? null) &&
      (x.targetHandle ?? null) === (y.targetHandle ?? null)
    )
  }
  return (
    a.parentId === b.parentId &&
    a.position.x === b.position.x &&
    a.position.y === b.position.y &&
    a.width === b.width &&
    a.height === b.height
  )
}

// Elements lead: the connections that go or come with them are only counted.
const withConnections = (verb: string, items: Item[]): string => {
  const elements = items.filter((item) => !isEdge(item))
  const edges = items.length - elements.length
  if (elements.length === 0 || edges === 0) return `${verb} ${subject(items)}`
  return `${verb} ${subject(elements)} and ${edges === 1 ? '1 connection' : `${edges} connections`}`
}

function describeItems({ added, removed, changed }: Difference): string | null {
  if (added.length && !removed.length) return withConnections('Added', added)
  if (removed.length && !added.length) return withConnections('Removed', removed)
  if (added.length || removed.length) {
    return `Changed ${subject([...added, ...removed, ...changed.map(([, now]) => now)])}`
  }
  if (changed.length === 0) return null

  if (changed.length === 1) {
    const [was, now] = changed[0]
    const from = labelOf(was)
    const to = labelOf(now)
    // A box that grows with its new name was still only renamed.
    if (from !== to && verbsOf(was, now).every((verb) => verb === 'Resized')) {
      return from && to ? `Renamed “${from}” to “${to}”` : `Relabelled ${nameOf(to ? now : was)}`
    }
  }
  const verbs = new Set(changed.flatMap(([was, now]) => verbsOf(was, now)))
  // Connections follow the elements they join: those say what was done.
  const elements = changed.filter(([, now]) => !isEdge(now))
  const led = elements.length > 0 && verbs.has('Moved') && !verbs.has('Changed')
  const items = (led ? elements : changed).map(([, now]) => now)
  if (led && elements.every(([was, now]) => verbsOf(was, now).join() === 'Moved')) {
    return `Moved ${subject(items)}`
  }
  const verb = verbs.size === 1 ? [...verbs][0] : 'Changed'
  return `${verb} ${subject(changed.map(([, now]) => now))}`
}

// The settings of the diagram that changed, as they are named.
export function fieldWords(fields: readonly DiagramField[]): string {
  const others = fields.filter((key) => key !== 'nodes' && key !== 'edges')
  const words = FIELD_WORDS[others[0]]
  return others.length === 1 ? words : `${words} and more`
}

export function describeNote(state: DiagramState, { nodeId, reloaded }: NoteStep): string {
  const node = state.nodes.find((n) => n.id === nodeId)
  const of = node ? nameOf(node) : 'a removed element'
  return `${reloaded ? 'Reloaded' : 'Edited'} the note of ${of}`
}

export function describeVersion(
  before: DiagramState,
  after: DiagramState,
  fields: readonly DiagramField[]
): string {
  const found: Difference = { added: [], removed: [], changed: [] }
  if (fields.includes('nodes')) difference(before.nodes, after.nodes, found)
  if (fields.includes('edges')) difference(before.edges, after.edges, found)
  const items = describeItems(found)
  if (items) return items
  if (fields.every((key) => key === 'nodes' || key === 'edges')) {
    return fields.includes('nodes') ? 'Reordered elements' : 'Changed'
  }
  return `Changed ${fieldWords(fields)}`
}
