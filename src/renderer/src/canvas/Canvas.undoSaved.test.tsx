import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { SaveDocumentRequest } from '@shared/document/documentSave'
import {
  diagramOf,
  elementMenu,
  entity,
  fill,
  measureElements,
  open,
  select,
  tap
} from './undoFixtures'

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

describe('undo of a note made by a save', () => {
  it('leaves the file, also when the element is then removed', async () => {
    const saveDocument = vi
      .fn()
      .mockResolvedValueOnce(saved({ a: { path: 'test/notes/Billing-a.md', stamp: '2:2' } }))
      .mockResolvedValue(saved({}))
    const { container } = await open(diagramOf([entity('a', 'Billing', 0)]), {
      saveDocument,
      readNotesWithStamp: vi.fn().mockResolvedValue({ content: '', stamp: null })
    })
    const request = (n: number): SaveDocumentRequest => saveDocument.mock.calls[n][0]
    const save = async (times: number): Promise<void> => {
      press('s')
      await waitFor(() => expect(saveDocument).toHaveBeenCalledTimes(times))
      await act(async () => {})
    }

    elementMenu(container, 'a', 'Open note')
    await waitFor(() => expect(document.querySelector('.notes-panel-toolbar')).toBeTruthy())
    const toolbar = document.querySelector('.notes-panel-toolbar') as HTMLElement
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Edit' }))
    fill(document.querySelector('.notes-panel-textarea') as Element, 'Why this exists')
    await save(1)

    press('z')
    await act(async () => {})
    await select(container, 'a')
    tap('Delete')
    await waitFor(() => expect(container.querySelector('.react-flow__node')).toBeNull())
    await save(2)

    expect(request(1).ops).toEqual([])
    expect(request(1).deleteNotes ?? []).toEqual([])
  })
})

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
