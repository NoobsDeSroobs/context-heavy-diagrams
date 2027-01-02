// "What have I changed?": the saved file against the diagram as it is, for the compare window and
// the close prompt, which answer it with the one comparison engine (ADR 0132).

import type { NotesContent } from '@shared/compare/classify'
import type { CompareSession } from '@shared/compare/session'
import { previewTextChange, sameText } from '@shared/compare/textPreview'
import { createEmptyDiagram, type DiagramFile } from '@shared/diagram'
import type { NoteShadow } from '@shared/document/documentSave'

// Note text not saved yet, which the diagram itself does not hold.
export function unsavedNotes(
  shadows: Record<string, NoteShadow>,
  next: DiagramFile
): Record<string, NotesContent> {
  const linked = new Map(next.nodes.map((n) => [n.id, n.data.notes !== undefined]))
  const found: Record<string, NotesContent> = {}
  for (const [id, shadow] of Object.entries(shadows)) {
    if (!shadow.dirty || !linked.has(id)) continue
    if (sameText(shadow.baselineContent, shadow.content)) continue
    found[id] = {
      state: !linked.get(id) && shadow.baselineContent === '' ? 'added' : 'changed',
      preview: previewTextChange(shadow.baselineContent, shadow.content)
    }
  }
  return found
}

// Null when the diagram has a file that could not be read. A diagram never saved is compared with
// an empty one.
export async function sinceSaveSession(
  path: string | null,
  next: DiagramFile,
  shadows: Record<string, NoteShadow>
): Promise<CompareSession | null> {
  const base = path ? await window.api.rereadDiagramForDiff(path) : createEmptyDiagram()
  if (!base) return null
  const name = path?.split(/[/\\]/).pop() ?? 'unsaved diagram'
  return {
    base,
    next,
    diagramPath: path,
    title: `Changes since last save: ${name} (saved → now)`,
    notesContent: unsavedNotes(shadows, next)
  }
}
