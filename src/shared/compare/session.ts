// What the main process holds for a compare window, and what the editor window hands over to open
// one: two whole versions of a diagram. A version cannot travel in the window's URL, so the window
// asks for it by id.

import type { DiagramFile } from '../diagram'
import type { NotesContent } from './classify.ts'

export interface CompareSession {
  // The earlier and the later version.
  base: DiagramFile
  next: DiagramFile
  // The diagram's file, so a custom icon or a Note resolves beside it; null when it was
  // never saved.
  diagramPath: string | null
  // What the window is called.
  title: string
  // Notes whose content differs between the two versions, by node id. Only a baseline
  // that has the old text (a git revision, the history) has this.
  notesContent?: Record<string, NotesContent>
  // For a removed element or connection, by id: what to bring it back from, when `base` is not the
  // last that held it.
  restoreFrom?: Record<string, DiagramFile>
  // The edge direction set to draw, when it is not the one the later version opens with.
  drawnDirectionSetId?: string
  // The later version is a file the editor has not read, so there is nothing to revert in it.
  unread?: boolean
}

// The note changes of a session as another window sends them: whatever is not one is left out.
export function readNotesContent(raw: unknown): Record<string, NotesContent> {
  const found: Record<string, NotesContent> = {}
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return found
  for (const [id, value] of Object.entries(raw)) {
    const { state, preview } = (value ?? {}) as Partial<NotesContent>
    if (state !== 'changed' && state !== 'added' && state !== 'removed') continue
    if (!Array.isArray(preview) || !preview.every((line) => typeof line === 'string')) continue
    found[id] = { state, preview }
  }
  return found
}
