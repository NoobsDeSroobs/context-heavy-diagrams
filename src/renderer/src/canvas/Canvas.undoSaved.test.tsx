import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { SaveDocumentRequest } from '@shared/document/documentSave'
import { diagramOf, entity, fill, measureElements, open } from './undoFixtures'

// What a save wrote back into an element (a note renamed with its element) holds for the steps
// before it too: the file has moved, whatever is undone.

beforeAll(measureElements)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const saved = (notes: Record<string, unknown>): Record<string, unknown> => ({
  status: 'saved',
  hubWritten: true,
  hubStamp: '2:2',
  notes,
  skippedMoves: [],
  warnings: [],
  conflicts: [],
  remaining: { hub: false, nodeIds: [] },
  deletedNotes: []
})

const press = (key: string): boolean => fireEvent.keyDown(window, { key, ctrlKey: true })

describe('undo across a save that renamed a note', () => {
  it('keeps the element on the note, and the next save renames it back', async () => {
    const saveDocument = vi
      .fn()
      .mockResolvedValueOnce(saved({ a: { path: 'test/notes/Invoicing-a.md', stamp: '2:2' } }))
      .mockResolvedValue(saved({}))
    await open(
      diagramOf([
        entity('a', 'Billing', 0, { data: { label: 'Billing', notes: 'test/notes/Billing-a.md' } })
      ]),
      {
        saveDocument,
        checkFiles: vi.fn(async (_path: string, files: unknown[]) =>
          files.map(() => ({ changed: false, stamp: '2:2' }))
        )
      }
    )
    const request = (n: number): SaveDocumentRequest => saveDocument.mock.calls[n][0]

    fireEvent.doubleClick(screen.getByText('Billing'))
    const field = document.querySelector('.react-flow__node textarea') as HTMLTextAreaElement
    fill(field, 'Invoicing')
    await act(async () => {})
    press('s')
    await waitFor(() => expect(saveDocument).toHaveBeenCalledTimes(1))
    await act(async () => {})

    press('z')
    await screen.findByText('Billing')
    press('s')
    await waitFor(() => expect(saveDocument).toHaveBeenCalledTimes(2))

    expect(request(1).diagram.nodes[0].data.label).toBe('Billing')
    expect(request(1).ops).toMatchObject([
      { nodeId: 'a', from: 'test/notes/Invoicing-a.md', to: 'test/notes/Billing-a.md' }
    ])
  })
})
