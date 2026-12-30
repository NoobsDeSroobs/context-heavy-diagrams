import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { SaveDocumentRequest } from '@shared/document/documentSave'
import { measureElements, menu, open, twoEntities } from './undoFixtures'

beforeAll(measureElements)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const press = (key: string, extra: Record<string, boolean> = {}): boolean =>
  fireEvent.keyDown(window, { key, ctrlKey: true, ...extra })

const changed = twoEntities()
changed.nodes[0].data.label = 'Invoicing'

async function reload(again = changed): Promise<ReturnType<typeof vi.fn>> {
  const saveDocument = vi.fn().mockResolvedValue({
    status: 'saved',
    hubWritten: true,
    hubStamp: '4:4',
    notes: {},
    skippedMoves: [],
    warnings: [],
    conflicts: [],
    remaining: { hub: false, nodeIds: [] },
    deletedNotes: []
  })
  await open(twoEntities(), {
    saveDocument,
    // Opened as it was, then read again.
    openDiagramAtPath: vi
      .fn()
      .mockResolvedValueOnce({ diagram: twoEntities(), stamp: '1:1' })
      .mockResolvedValue({ diagram: again, stamp: '3:3' })
  })
  await screen.findByText('Billing')
  menu('File', 'Reload')
  return saveDocument
}

async function save(saveDocument: ReturnType<typeof vi.fn>): Promise<SaveDocumentRequest> {
  press('s')
  await waitFor(() => expect(saveDocument).toHaveBeenCalled())
  return saveDocument.mock.calls[0][0]
}

describe('undo after a reload', () => {
  // The older stamp is what makes the save ask before writing over the outside change.
  it('saves against the file as it was before, so that the save asks', async () => {
    const saveDocument = await reload()
    await screen.findByText('Invoicing')
    press('z')
    await screen.findByText('Billing')
    expect((await save(saveDocument)).expectedHubStamp).toBe('1:1')
  })

  it('saves against the reloaded file again once redone', async () => {
    const saveDocument = await reload()
    await screen.findByText('Invoicing')
    press('z')
    await screen.findByText('Billing')
    press('z', { shiftKey: true })
    await screen.findByText('Invoicing')
    press('z')
    press('z', { shiftKey: true })
    await screen.findByText('Invoicing')
    // A redone reload is the file as read: nothing to write.
    press('z')
    await screen.findByText('Billing')
    press('z', { shiftKey: true })
    await screen.findByText('Invoicing')
    expect((await save(saveDocument)).expectedHubStamp).toBe('3:3')
  })

  it('announces the outside change again, until redone', async () => {
    await reload()
    await screen.findByText('Invoicing')
    // The file on disk is the changed one from now on.
    vi.mocked(window.api.checkFiles).mockImplementation(async (_path, files) =>
      files.map((f) => ({ changed: f.stamp !== '3:3', stamp: '3:3' }))
    )
    expect(screen.queryByText(/Changed outside the app/)).toBeNull()
    press('z')
    await screen.findByText(/Changed outside the app/)
    press('z', { shiftKey: true })
    await waitFor(() => expect(screen.queryByText(/Changed outside the app/)).toBeNull())
  })

  it('is nothing to undo when the file had not changed', async () => {
    const saveDocument = await reload(twoEntities())
    await waitFor(() => expect(window.api.openDiagramAtPath).toHaveBeenCalledTimes(2))
    press('z')
    expect((await save(saveDocument)).writeHub).toBe(false)
  })
})
