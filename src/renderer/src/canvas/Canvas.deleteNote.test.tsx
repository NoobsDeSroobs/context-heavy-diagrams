import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DiagramFile } from '@shared/diagram'
import type { SaveDocumentRequest } from '@shared/document/documentSave'
import { renderCanvas } from './canvasHarness'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const entity = (
  id: string,
  label: string,
  x: number,
  notes: string
): DiagramFile['nodes'][number] => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  size: { width: 140, height: 60 },
  zIndex: 40,
  data: { label, notes }
})

// Two elements with a note each, named as the editor names them.
const withNotes = (second = 'test/notes/Ticketing-b.md'): DiagramFile => ({
  version: 1,
  nodes: [
    entity('a', 'Billing', 0, 'test/notes/Billing-a.md'),
    entity('b', 'Ticketing', 300, second)
  ],
  edges: []
})

const saved = (
  deletedNotes: { path: string; content: string }[] = []
): Record<string, unknown> => ({
  status: 'saved',
  hubWritten: true,
  hubStamp: '2:2',
  notes: {},
  skippedMoves: [],
  warnings: [],
  conflicts: [],
  remaining: { hub: false, nodeIds: [] },
  deletedNotes
})

const key = (k: string, extra: Record<string, boolean> = {}): void => {
  fireEvent.keyDown(window, { key: k, ctrlKey: true, ...extra })
}
const entityCount = (c: HTMLElement): number => c.querySelectorAll('.entity-node').length
const requestAt = (api: Record<string, unknown>, n: number): SaveDocumentRequest =>
  (api.saveDocument as ReturnType<typeof vi.fn>).mock.calls[n][0]

async function removeFirstElement(container: HTMLElement): Promise<void> {
  await screen.findByText('Billing')
  fireEvent.click(container.querySelector('.react-flow__node') as Element)
  await waitFor(() =>
    expect(container.querySelectorAll('.react-flow__node.selected')).toHaveLength(1)
  )
  fireEvent.keyDown(document.body, { key: 'Delete' })
  await waitFor(() => expect(entityCount(container)).toBe(1))
}

describe('an element deleted in the editor takes its note with it, at save', () => {
  it('asks for the note of the removed element to be deleted, and for no other', async () => {
    const { api, container } = renderCanvas(withNotes(), {
      saveDocument: vi.fn(async () => saved())
    })
    await removeFirstElement(container)
    expect(api.saveDocument).not.toHaveBeenCalled()

    key('s')
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(1))
    const request = requestAt(api, 0)
    expect(request.deleteNotes).toEqual(['test/notes/Billing-a.md'])
    expect(request.diagram.nodes.map((n) => n.id)).toEqual(['b'])
    expect(request.ops).toEqual([])
  })

  it('does not ask again once it is saved', async () => {
    const { api, container } = renderCanvas(withNotes(), {
      saveDocument: vi.fn(async () => saved([{ path: 'test/notes/Billing-a.md', content: 'x' }]))
    })
    await removeFirstElement(container)
    key('s')
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Entity' }))
    await waitFor(() => expect(entityCount(container)).toBe(2))
    key('s')
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(2))
    expect(requestAt(api, 1).deleteNotes).toEqual([])
  })

  it('keeps a note another element still points at', async () => {
    const { api, container } = renderCanvas(withNotes('test/notes/Billing-a.md'), {
      saveDocument: vi.fn(async () => saved())
    })
    await removeFirstElement(container)
    key('s')
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(1))
    expect(requestAt(api, 0).deleteNotes).toEqual([])
  })

  it('writes the note back when the removal is undone after the save', async () => {
    // The first save deletes the note; the second writes it, as the main process reports it.
    const saveDocument = vi
      .fn()
      .mockResolvedValueOnce(
        saved([{ path: 'test/notes/Billing-a.md', content: 'about billing\n' }])
      )
      .mockResolvedValue({
        ...saved(),
        notes: { a: { path: 'test/notes/Billing-a.md', stamp: '3:3' } }
      })
    const { api, container } = renderCanvas(withNotes(), { saveDocument })
    await removeFirstElement(container)
    key('s')
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(1))

    key('z')
    await waitFor(() => expect(entityCount(container)).toBe(2))
    key('s')
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(2))
    const again = requestAt(api, 1)
    expect(again.deleteNotes).toEqual([])
    expect(again.ops).toEqual([
      {
        kind: 'write',
        nodeId: 'a',
        from: 'test/notes/Billing-a.md',
        to: 'test/notes/Billing-a.md',
        content: 'about billing\n',
        expectedStamp: null
      }
    ])
    expect(again.diagram.nodes.map((n) => n.id)).toEqual(['a', 'b'])

    // Written back once: a third save has nothing to write again.
    key('s')
    await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(3))
    expect(requestAt(api, 2).ops).toEqual([])
  })
})
