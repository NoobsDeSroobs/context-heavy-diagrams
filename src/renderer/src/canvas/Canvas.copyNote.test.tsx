import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DiagramFile } from '@shared/diagram'
import type { NoteOp, SaveDocumentRequest } from '@shared/document/documentSave'
import { renderCanvas } from './canvasHarness'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// A copy of an element has a note of its own, never its original's: copy, cut and Ctrl+D, in the
// diagram and across diagrams.

const BILLING_TEXT = 'Billing sends the invoice.\n'

const diagram = (): DiagramFile => ({
  version: 1,
  nodes: [
    {
      id: 'a',
      type: 'entity',
      position: { x: 0, y: 0 },
      size: { width: 140, height: 60 },
      zIndex: 40,
      data: { label: 'Billing', notes: 'test/notes/Billing-a.md' }
    },
    {
      id: 'b',
      type: 'entity',
      position: { x: 300, y: 0 },
      size: { width: 140, height: 60 },
      zIndex: 40,
      data: { label: 'Ticketing' }
    }
  ],
  edges: []
})

const saved = (): Record<string, unknown> => ({
  status: 'saved',
  hubWritten: true,
  hubStamp: '2:2',
  notes: {},
  skippedMoves: [],
  warnings: [],
  conflicts: [],
  remaining: { hub: false, nodeIds: [] },
  deletedNotes: []
})

const key = (k: string): void => {
  fireEvent.keyDown(window, { key: k, ctrlKey: true })
}
const entityCount = (c: HTMLElement): number => c.querySelectorAll('.entity-node').length
const select = (c: HTMLElement, id: string): void => {
  fireEvent.click(c.querySelector(`.react-flow__node[data-id="${id}"]`) as Element)
}

// The bridge: a clipboard that holds what was copied, and the one note file there is.
function bridge(): Record<string, unknown> {
  let clipboard = ''
  return {
    copyToClipboard: vi.fn((text: string) => {
      clipboard = text
    }),
    readClipboardText: vi.fn(() => clipboard),
    readNotesWithStamp: vi.fn(async (_dir: string, path: string) => ({
      content: path === 'test/notes/Billing-a.md' ? BILLING_TEXT : '',
      stamp: '1:1'
    })),
    saveDocument: vi.fn(async () => saved())
  }
}

async function copyOf(
  api: Record<string, unknown>,
  c: HTMLElement,
  id: string,
  how: 'c' | 'x' = 'c'
): Promise<void> {
  select(c, id)
  key(how)
  await waitFor(() => expect(api.copyToClipboard).toHaveBeenCalled())
}

async function saveAndRequest(api: Record<string, unknown>): Promise<SaveDocumentRequest> {
  key('s')
  await waitFor(() => expect(api.saveDocument).toHaveBeenCalledTimes(1))
  return (api.saveDocument as ReturnType<typeof vi.fn>).mock.calls[0][0]
}

const writes = (ops: NoteOp[]): Extract<NoteOp, { kind: 'write' }>[] =>
  ops.filter((op): op is Extract<NoteOp, { kind: 'write' }> => op.kind === 'write')

describe('a copied element gets a note of its own', () => {
  it('puts the note text on the clipboard and leaves it out of nothing else', async () => {
    const { api, container } = renderCanvas(diagram(), bridge())
    await screen.findByText('Billing')
    await copyOf(api, container, 'a')
    const payload = JSON.parse((api.copyToClipboard as ReturnType<typeof vi.fn>).mock.calls[0][0])
    expect(payload.notes).toEqual({ a: BILLING_TEXT })
    // An element without a note adds nothing.
    select(container, 'b')
    key('c')
    await waitFor(() => expect(api.copyToClipboard).toHaveBeenCalledTimes(2))
    const second = JSON.parse((api.copyToClipboard as ReturnType<typeof vi.fn>).mock.calls[1][0])
    expect(second.notes).toBeUndefined()
  })

  it('pastes it with a new note file, and the original keeps its own', async () => {
    const { api, container } = renderCanvas(diagram(), bridge())
    await screen.findByText('Billing')
    await copyOf(api, container, 'a')
    key('v')
    await waitFor(() => expect(entityCount(container)).toBe(3))

    const request = await saveAndRequest(api)
    const [write, ...others] = writes(request.ops)
    expect(others).toEqual([])
    expect(request.ops).toHaveLength(1)
    // A new file for the copy: nothing is moved or removed from the original.
    expect(write.from).toBeNull()
    expect(write.content).toBe(BILLING_TEXT)
    expect(write.to).toMatch(/^test\/notes\/Billing-.+\.md$/)
    expect(write.to).not.toBe('test/notes/Billing-a.md')
    expect(request.deleteNotes).toEqual([])
    const pointers = request.diagram.nodes.flatMap((n) => (n.data.notes ? [n.data.notes] : []))
    expect(pointers).toHaveLength(2)
    expect(new Set(pointers).size).toBe(2)
    expect(request.diagram.nodes.find((n) => n.id === 'a')?.data.notes).toBe(
      'test/notes/Billing-a.md'
    )
  })

  it('pastes a cut element with a note of its own, and the original is deleted at save', async () => {
    const { api, container } = renderCanvas(diagram(), bridge())
    await screen.findByText('Billing')
    await copyOf(api, container, 'a', 'x')
    await waitFor(() => expect(entityCount(container)).toBe(1))
    key('v')
    await waitFor(() => expect(entityCount(container)).toBe(2))

    const request = await saveAndRequest(api)
    expect(request.deleteNotes).toEqual(['test/notes/Billing-a.md'])
    const [write] = writes(request.ops)
    expect(write.content).toBe(BILLING_TEXT)
    expect(write.from).toBeNull()
    expect(request.ops).toHaveLength(1)
  })

  it('makes the note from the clipboard alone, across diagrams', async () => {
    // Copied in another diagram, whose note file this one never sees.
    const clipboard = JSON.stringify({
      chdClipboard: true,
      version: 1,
      sourceDiagramBaseName: 'shop-before',
      edges: [],
      notes: { pay: 'Charges a card.\n' },
      nodes: [
        {
          id: 'pay',
          type: 'entity',
          position: { x: 0, y: 0 },
          width: 140,
          height: 60,
          data: { label: 'Payments', notes: 'shop-before/notes/Payments-pay.md' }
        }
      ]
    })
    const { api, container } = renderCanvas(diagram(), {
      ...bridge(),
      readClipboardText: vi.fn(() => clipboard)
    })
    await screen.findByText('Billing')
    key('v')
    await waitFor(() => expect(entityCount(container)).toBe(3))

    const request = await saveAndRequest(api)
    const [write] = writes(request.ops)
    expect(request.ops).toHaveLength(1)
    expect(write.from).toBeNull()
    expect(write.content).toBe('Charges a card.\n')
    expect(write.to).toMatch(/^test\/notes\/Payments-.+\.md$/)
    const paths = request.diagram.nodes.flatMap((n) => (n.data.notes ? [n.data.notes] : []))
    expect(paths).not.toContain('shop-before/notes/Payments-pay.md')
    expect(paths).toContain(write.to)
  })

  it('pastes without a note path when the payload has no text (an older build, an empty note)', async () => {
    const clipboard = JSON.stringify({
      chdClipboard: true,
      version: 1,
      sourceDiagramBaseName: 'test',
      edges: [],
      nodes: [
        {
          id: 'old',
          type: 'entity',
          position: { x: 0, y: 0 },
          width: 140,
          height: 60,
          data: { label: 'Old', notes: 'test/notes/Billing-a.md' }
        }
      ]
    })
    const { api, container } = renderCanvas(diagram(), {
      ...bridge(),
      readClipboardText: vi.fn(() => clipboard)
    })
    await screen.findByText('Billing')
    key('v')
    await waitFor(() => expect(entityCount(container)).toBe(3))

    const request = await saveAndRequest(api)
    expect(request.ops).toEqual([])
    const pasted = request.diagram.nodes.find((n) => n.data.label === 'Old')
    expect(pasted?.data.notes).toBeUndefined()
  })

  it('duplicates with Ctrl+D into a note of its own', async () => {
    const { api, container } = renderCanvas(diagram(), bridge())
    await screen.findByText('Billing')
    select(container, 'a')
    key('d')
    await waitFor(() => expect(entityCount(container)).toBe(3))
    // The copy's note arrives once the original's text has been read.
    await waitFor(() => expect(api.readNotesWithStamp).toHaveBeenCalled())

    const request = await saveAndRequest(api)
    const [write] = writes(request.ops)
    expect(request.ops).toHaveLength(1)
    expect(write.from).toBeNull()
    expect(write.content).toBe(BILLING_TEXT)
    expect(write.to).not.toBe('test/notes/Billing-a.md')
    expect(request.deleteNotes).toEqual([])
  })
})
