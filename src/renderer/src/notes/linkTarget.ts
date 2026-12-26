import type { Edge, Node } from '@xyflow/react'
import type { VisibilitySet } from '@shared/diagram'
import type { NoteLink } from '@shared/notes/noteLinks'
import { visibleFilter } from '@shared/visibility/visibility'
import { setIdsOf } from '../visibility/hiding'

// The kinds of element that carry a note.
const NOTE_TYPES = new Set(['entity', 'container', 'text'])

export const canHaveNote = (node: Node): boolean => NOTE_TYPES.has(node.type ?? '')

export interface LinkTarget {
  kind: 'node' | 'edge' | 'set'
  // What to highlight and bring into view: only what can be seen.
  nodeIds: string[]
  edgeIds: string[]
  // What a click says is wrong, or null: the target is hidden, or there is no note to open.
  warning: string | null
  // The element whose note to open, when the link asks for one and there is one.
  noteOf: string | null
}

export interface LinkWorld {
  nodes: Node[]
  edges: Edge[]
  sets: VisibilitySet[]
  hiddenSetIds: ReadonlySet<string>
  // Whether an element has a note, as a file or as text not yet saved.
  hasNote: (node: Node) => boolean
}

export const GONE = 'This link points to something that is no longer in the diagram.'

const firstLine = (value: unknown): string =>
  typeof value === 'string' ? value.split('\n')[0].trim() : ''

const quoted = (names: string[]): string => names.map((n) => `"${n}"`).join(' or ')

const KIND_NAMES: Record<string, string> = { stencil: 'A behaviour', line: 'A line' }

// What a link in a note leads to, or null when nothing in the diagram has its id.
export function linkTarget(link: NoteLink, world: LinkWorld): LinkTarget | null {
  const { nodes, edges, sets, hiddenSetIds } = world
  const visible = visibleFilter(sets, hiddenSetIds)
  const hiddenBy = (element: Node | Edge): string[] => {
    const ids = setIdsOf(element) ?? []
    return sets.filter((s) => ids.includes(s.id) && hiddenSetIds.has(s.id)).map((s) => s.name)
  }
  const hiddenWarning = (what: string, element: Node | Edge): string => {
    const names = hiddenBy(element)
    const sets = names.length > 0 ? ` Turn on the visibility set ${quoted(names)} to see it.` : ''
    return `${what} is hidden.${sets}`
  }

  const node = nodes.find((n) => n.id === link.id)
  if (node) {
    const label = firstLine(node.data?.label)
    const what = label ? `"${label}"` : 'The linked element'
    const seen = visible(setIdsOf(node))
    let warning = seen ? null : hiddenWarning(what, node)
    let noteOf: string | null = null
    if (link.note) {
      if (!canHaveNote(node)) {
        warning = `${KIND_NAMES[node.type ?? ''] ?? 'This element'} has no note.`
      } else if (!world.hasNote(node)) {
        warning = `${what} has no note.`
      } else {
        noteOf = node.id
      }
    }
    return { kind: 'node', nodeIds: seen ? [node.id] : [], edgeIds: [], warning, noteOf }
  }

  const edge = edges.find((e) => e.id === link.id)
  if (edge) {
    const seen = visible(setIdsOf(edge))
    const warning = link.note
      ? 'A connection has no note.'
      : seen
        ? null
        : hiddenWarning('The linked connection', edge)
    return { kind: 'edge', nodeIds: [], edgeIds: seen ? [edge.id] : [], warning, noteOf: null }
  }

  const set = sets.find((s) => s.id === link.id)
  if (set) {
    const inSet = (element: Node | Edge): boolean => setIdsOf(element)?.includes(set.id) === true
    const members = [...nodes.filter(inSet), ...edges.filter(inSet)]
    const nodeIds = nodes.filter((n) => inSet(n) && visible(setIdsOf(n))).map((n) => n.id)
    const edgeIds = edges.filter((e) => inSet(e) && visible(setIdsOf(e))).map((e) => e.id)
    let warning: string | null = null
    if (link.note) warning = 'A visibility set has no note.'
    else if (members.length === 0) warning = `The visibility set "${set.name}" has nothing in it.`
    else if (nodeIds.length === 0 && edgeIds.length === 0) {
      warning = `The visibility set "${set.name}" is hidden.`
    }
    return { kind: 'set', nodeIds, edgeIds, warning, noteOf: null }
  }
  return null
}

// A link leads nowhere when its target is gone, or it asks for a note that is not there. A hidden
// target is not dead.
export function isDeadLink(link: NoteLink, world: LinkWorld): boolean {
  const target = linkTarget(link, world)
  return target === null || (link.note && target.noteOf === null)
}
