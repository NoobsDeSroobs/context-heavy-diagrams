import type { Edge, Node } from '@xyflow/react'
import type { DiagramFile } from '@shared/diagram'
import type { NotesContent } from '@shared/compare/classify'
import type { CompareSession } from '@shared/compare/session'
import { previewTextChange, sameText } from '@shared/compare/textPreview'
import {
  emptyDiagramState,
  type Between,
  type DiagramState,
  type NoteStep,
  type Versions
} from '../canvas/diagramStore'
import { toDiagramFile } from '../document/diagramConversion'
import { absolutePosition } from '../nodes/nodePosition'
import { wordsFor } from './versionWords'

// Two steps of the history, shown in the compare window.

// What the picker lists for a step: enough to recognise it, and the number to ask for it by.
export interface StepChoice {
  point: number
  words: string
  at: number
  pinned: boolean
}

export interface StepChoices {
  // Newest first, as in the History panel.
  list: StepChoice[]
  // The place in `list` of the diagram as it is now.
  current: number
}

export function stepChoices({ list, current }: Versions): StepChoices {
  return {
    list: list
      .map((version) => ({
        point: version.point,
        words: wordsFor(version),
        at: version.at,
        pinned: version.pinned
      }))
      .reverse(),
    current: list.length - 1 - current
  }
}

const fileOf = (state: DiagramState): DiagramFile =>
  toDiagramFile(
    state.nodes,
    state.edges,
    state.metadata,
    state.requiredTags,
    state.highlights,
    state.legend,
    state.gravityPresets,
    state.maxConnectionPointsPerSide,
    state.edgeDirectionSets,
    state.activeEdgeDirectionSetId,
    state.security,
    state.fontFamily,
    state.visibilitySets,
    state.stories,
    state.edgeLabelBackground
  )

// The notes whose text differs between the two versions: what the first step in between started
// from, against what the last one left. `notes` is oldest first.
function noteChanges(
  base: DiagramFile,
  next: DiagramFile,
  notes: NoteStep[]
): Record<string, NotesContent> {
  const linked = (file: DiagramFile): Set<string> =>
    new Set(file.nodes.filter((node) => node.data.notes).map((node) => node.id))
  const before = linked(base)
  const after = linked(next)
  const texts = new Map<string, { before: string; after: string }>()
  for (const step of notes) {
    const held = texts.get(step.nodeId)
    if (held) held.after = step.after
    else texts.set(step.nodeId, { before: step.before, after: step.after })
  }
  const found: Record<string, NotesContent> = {}
  for (const [nodeId, text] of texts) {
    // A note linked or unlinked between the two is listed as that already.
    if (!before.has(nodeId) || !after.has(nodeId) || sameText(text.before, text.after)) continue
    found[nodeId] = { state: 'changed', preview: previewTextChange(text.before, text.after) }
  }
  return found
}

// The last version that held each element and connection which `base` has and `next` has not.
function lastHeld({ base, next, path }: Between): Map<string, DiagramState> {
  const ids = (state: DiagramState): string[] => [...state.nodes, ...state.edges].map((i) => i.id)
  const kept = new Set(ids(next))
  const gone = new Set(ids(base).filter((id) => !kept.has(id)))
  const held = new Map<string, DiagramState>()
  for (let at = path.length - 1; at >= 0 && held.size < gone.size; at--) {
    for (const id of ids(path[at])) if (gone.has(id) && !held.has(id)) held.set(id, path[at])
  }
  return held
}

// What it takes to put one element or connection back as that version had it: the connections it
// had, the elements at their other ends and the containers around them all.
function around(state: DiagramState, id: string): DiagramState {
  const edges = state.edges.filter((e) => e.id === id || e.source === id || e.target === id)
  const wanted = new Set([id, ...edges.flatMap((e) => [e.source, e.target])])
  const byId = new Map(state.nodes.map((n) => [n.id, n]))
  // A set takes what is added to it while it is walked, so this climbs to the outermost.
  for (const nodeId of wanted) {
    const parent = byId.get(nodeId)?.parentId
    if (parent !== undefined) wanted.add(parent)
  }
  return {
    ...state,
    nodes: state.nodes.filter((n) => wanted.has(n.id)),
    edges,
    security: emptyDiagramState().security
  }
}

// The base with what was removed drawn where it was removed from. One that had changed container
// by then stands on its own at the same place, as that container may not be in the base.
function asLastSeen(base: DiagramState, held: Map<string, DiagramState>): DiagramState {
  const node = (was: Node): Node => {
    const state = held.get(was.id)
    const last = state?.nodes.find((n) => n.id === was.id)
    if (!state || !last) return was
    if (last.parentId === was.parentId) return last
    const byId = new Map(state.nodes.map((n) => [n.id, n]))
    const moved: Node = { ...last, position: absolutePosition(last, byId) }
    delete moved.parentId
    return moved
  }
  const edge = (was: Edge): Edge => {
    const last = held.get(was.id)?.edges.find((e) => e.id === was.id)
    return last ? { ...was, data: last.data } : was
  }
  return { ...base, nodes: base.nodes.map(node), edges: base.edges.map(edge) }
}

export function compareStepsSession(between: Between, diagramPath: string | null): CompareSession {
  const held = lastHeld(between)
  const base = fileOf(asLastSeen(between.base, held))
  const next = fileOf(between.next)
  const name = diagramPath?.split(/[/\\]/).pop() ?? 'unsaved diagram'
  return {
    base,
    next,
    diagramPath,
    title: `Compare history steps: ${name} (earlier step → later step)`,
    notesContent: noteChanges(base, next, between.notes),
    restoreFrom: Object.fromEntries([...held].map(([id, state]) => [id, fileOf(around(state, id))]))
  }
}
