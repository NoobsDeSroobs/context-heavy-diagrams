import type { DiagramFile } from '@shared/diagram'
import type { NotesContent } from '@shared/compare/classify'
import type { CompareSession } from '@shared/compare/session'
import { previewTextChange, sameText } from '@shared/compare/textPreview'
import type { Between, DiagramState, NoteStep, Versions } from '../canvas/diagramStore'
import { toDiagramFile } from '../document/diagramConversion'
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

export function compareStepsSession(between: Between, diagramPath: string | null): CompareSession {
  const base = fileOf(between.base)
  const next = fileOf(between.next)
  const name = diagramPath?.split(/[/\\]/).pop() ?? 'unsaved diagram'
  return {
    base,
    next,
    diagramPath,
    title: `Compare history steps: ${name} (earlier step → later step)`,
    notesContent: noteChanges(base, next, between.notes),
    noRevert: true
  }
}
