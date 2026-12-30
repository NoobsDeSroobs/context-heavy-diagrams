import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DiagramFile } from '@shared/diagram'
import type { SaveDocumentRequest } from '@shared/document/documentSave'
import { renderCanvas } from './canvasHarness'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// What the editor does when a note's name is already a file.

const PATH = 'test/notes/Billing-a.md'

const diagram = (notes?: string): DiagramFile => ({
  version: 1,
  nodes: [
    {
      id: 'a',
      type: 'entity',
      position: { x: 0, y: 0 },
      size: { width: 140, height: 60 },
      zIndex: 40,
      data: { label: 'Billing', ...(notes ? { notes } : {}) }
    }
  ],
  edges: []
})

const saved = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  status: 'saved',
  hubWritten: true,
  hubStamp: '2:2',
  notes: {},
  skippedMoves: [],
  warnings: [],
  conflicts: [],
  remaining: { hub: false, nodeIds: [] },
  deletedNotes: [],
  ...over
})

// The app looks for outside changes to the files it has read.
const checkFiles = vi.fn(async (_path: string, files: unknown[]) =>
  files.map(() => ({ changed: false, stamp: '3:3' }))
)

const save = (): boolean => fireEvent.keyDown(window, { key: 's', ctrlKey: true })
const requestAt = (api: Record<string, unknown>, n: number): SaveDocumentRequest =>
  (api.saveDocument as ReturnType<typeof vi.fn>).mock.calls[n][0]
const textarea = (container: HTMLElement): HTMLTextAreaElement =>
  container.querySelector('.notes-panel-textarea') as HTMLTextAreaElement

async function typeNote(container: HTMLElement, text: string): Promise<void> {
  await screen.findByText('Billing')
  fireEvent.contextMenu(container.querySelector('.react-flow__node[data-id="a"] > div')!)
  fireEvent.click(await screen.findByText('Open note'))
  // A note opens rendered.
  await waitFor(() => expect(container.querySelector('.notes-panel-toolbar')).toBeTruthy())
  const toolbar = container.querySelector('.notes-panel-toolbar') as HTMLElement
  fireEvent.click(within(toolbar).getByRole('button', { name: 'Edit' }))
  await waitFor(() => expect(textarea(container)).toBeTruthy())
  fireEvent.change(textarea(container), { target: { value: text } })
}

const taken = saved({
  conflicts: [{ kind: 'note', path: PATH, nodeId: 'a', exists: true }],
  remaining: { hub: true, nodeIds: ['a'] }
})

describe('a new note whose name a file already has', () => {
  const setup = (): ReturnType<typeof renderCanvas> =>
    renderCanvas(diagram(), {
      saveDocument: vi.fn().mockResolvedValueOnce(taken).mockResolvedValue(saved()),
      checkFiles,
      readNotesWithStamp: vi.fn(async () => ({ content: 'the old note', stamp: '3:3' }))
    })

  it('loads the file, and the element keeps it', async () => {
    const { api, container } = setup()
    await typeNote(container, 'typed')
    save()
    fireEvent.click(await screen.findByRole('button', { name: 'Load it' }))
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(2))
    const second = requestAt(api, 1)
    expect([second.writeHub, second.ops]).toEqual([true, []])
    expect(second.diagram.nodes[0].data.notes).toBe(PATH)
    await waitFor(() => expect(textarea(container).value).toBe('the old note'))

    save()
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(3))
    expect(requestAt(api, 2).ops).toEqual([])
    expect(requestAt(api, 2).diagram.nodes[0].data.notes).toBe(PATH)
  })

  it('overwrites it with what was typed', async () => {
    const { api, container } = setup()
    await typeNote(container, 'typed')
    save()
    fireEvent.click(await screen.findByRole('button', { name: 'Overwrite' }))
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(2))
    const second = requestAt(api, 1)
    expect(second.overwrite).toBe(true)
    expect(second.ops).toMatchObject([{ kind: 'write', to: PATH, content: 'typed' }])
  })
})

describe('a renamed note whose new name is taken', () => {
  it('is remembered under the name it was given', async () => {
    const old = 'test/notes/Old-a.md'
    const given = 'test/notes/Billing-a-1.md'
    const { api, container } = renderCanvas(diagram(old), {
      checkFiles,
      saveDocument: vi
        .fn()
        .mockResolvedValueOnce(saved({ notes: { a: { path: given, stamp: '4:4' } } }))
        .mockResolvedValue(saved()),
      readNotesWithStamp: vi.fn(async () => ({ content: 'before', stamp: '3:3' }))
    })
    await typeNote(container, 'after')
    save()
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(1))
    expect(requestAt(api, 0).ops).toMatchObject([{ kind: 'write', from: old, to: PATH }])

    // Removing the element deletes the file it really has.
    fireEvent.click(container.querySelector('.react-flow__node') as Element)
    await waitFor(() =>
      expect(container.querySelectorAll('.react-flow__node.selected')).toHaveLength(1)
    )
    fireEvent.keyDown(document.body, { key: 'Delete' })
    await waitFor(() => expect(container.querySelectorAll('.react-flow__node')).toHaveLength(0))
    save()
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(2))
    expect(requestAt(api, 1).deleteNotes).toEqual([given])
  })
})
