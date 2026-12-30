import { act, fireEvent, waitFor } from '@testing-library/react'
import { expect, vi } from 'vitest'
import { serializeDiagram } from '@shared/diagram'
import type { SaveDocumentRequest } from '@shared/document/documentSave'

// Test helper: the one check every change that can be undone has to pass. It reads the diagram the
// way the main process gets it, by saving, so it covers whatever the file would hold.

const SAVED = {
  status: 'saved',
  hubWritten: true,
  hubStamp: '2:2',
  notes: {},
  skippedMoves: [],
  warnings: [],
  conflicts: [],
  remaining: { hub: false, nodeIds: [] },
  deletedNotes: []
}

// Pass to `renderCanvas` so that saving works.
export const savingBridge = (): Record<string, unknown> => ({
  saveDocument: vi.fn(async () => SAVED),
  checkFiles: vi.fn(async (_path: string, files: unknown[]) =>
    files.map(() => ({ changed: false, stamp: '2:2' }))
  )
})

const press = (key: string, extra: Record<string, boolean> = {}): boolean =>
  fireEvent.keyDown(window, { key, ctrlKey: true, ...extra })

async function save(
  api: Record<string, unknown>
): Promise<{ text: string; unsavedBefore: boolean }> {
  const bridge = api.saveDocument as ReturnType<typeof vi.fn>
  const count = bridge.mock.calls.length
  press('s')
  await waitFor(() => expect(bridge).toHaveBeenCalledTimes(count + 1))
  // Let the save finish: it marks the diagram as saved when the answer arrives.
  await act(async () => {})
  const request = bridge.mock.calls[count][0] as SaveDocumentRequest
  return { text: serializeDiagram(request.diagram), unsavedBefore: request.writeHub }
}

// `gap` marks a change undo does not cover yet. The check then asserts that it still does not, so
// the mark has to be removed the day it is covered.
export async function checkUndo(
  api: Record<string, unknown>,
  change: () => Promise<void>,
  gap?: 'not undone yet'
): Promise<void> {
  const before = await save(api)
  await change()
  const after = await save(api)
  expect(after.text, 'the change reaches the file').not.toBe(before.text)
  expect(after.unsavedBefore, 'the change counts as unsaved').toBe(true)

  press('z')
  const undone = await save(api)
  if (gap) {
    expect(undone.text, 'undo covers this now: remove the gap mark').not.toBe(before.text)
    return
  }
  expect(undone.text, 'undo gives back what was there').toBe(before.text)
  expect(undone.unsavedBefore, 'an undo counts as unsaved').toBe(true)

  press('z', { shiftKey: true })
  const redone = await save(api)
  expect(redone.text, 'redo gives back the change').toBe(after.text)
  expect(redone.unsavedBefore, 'a redo counts as unsaved').toBe(true)
}
