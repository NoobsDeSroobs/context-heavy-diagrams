import { describe, expect, it } from 'vitest'
import type { DiagramFile } from '@shared/diagram'
import { newNoteShadow, type NoteShadow } from '@shared/document/documentSave'
import { unsavedNotes } from './sinceSave'

const diagram: DiagramFile = {
  version: 1,
  nodes: [
    { id: 'a', type: 'entity', position: { x: 0, y: 0 }, data: { label: 'A', notes: 'a.md' } },
    { id: 'b', type: 'entity', position: { x: 0, y: 100 }, data: { label: 'B' } }
  ],
  edges: []
}

const typed = (id: string, before: string, content: string): NoteShadow => ({
  ...newNoteShadow(id),
  baselineContent: before,
  content,
  dirty: before !== content
})

describe('the note text not saved yet', () => {
  it('is what was typed over what the file held, or a new note', () => {
    const found = unsavedNotes(
      { a: typed('a', 'one', 'two'), b: typed('b', '', 'first words') },
      diagram
    )
    expect(found.a.state).toBe('changed')
    expect(found.b.state).toBe('added')
  })

  it('leaves out a note not typed into, and one of an element no longer there', () => {
    const shadows = { a: typed('a', 'one', 'one'), gone: typed('gone', '', 'text') }
    expect(unsavedNotes(shadows, diagram)).toEqual({})
  })
})
