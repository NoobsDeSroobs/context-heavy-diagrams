import { act, fireEvent, waitFor } from '@testing-library/react'
import { expect, vi } from 'vitest'
import { serializeDiagram } from '@shared/diagram'
import type { SaveDocumentRequest } from '@shared/document/documentSave'

// Test helper: the one check every change that can be undone has to pass. It reads the diagram the
// way the main process gets it, by saving, so it covers whatever the file would hold.

type Api = Record<string, unknown>
type Change = () => Promise<void> | void
// Marks what undo does not do yet. The check then asserts that it still does not, so the mark has
// to be removed the day it does.
export type Gap = 'not undone yet' | 'saved at once, not undone yet'
// For a change that leaves nothing to save: written to the file as it is made, or read from it.
export type SavedAtOnce = 'saved at once'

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
export const savingBridge = (): Api => ({
  saveDocument: vi.fn(async () => SAVED),
  checkFiles: vi.fn(async (_path: string, files: unknown[]) =>
    files.map(() => ({ changed: false, stamp: '2:2' }))
  )
})

const press = (key: string, extra: Record<string, boolean> = {}): boolean =>
  fireEvent.keyDown(window, { key, ctrlKey: true, ...extra })

interface Saved {
  text: string
  unsavedBefore: boolean
}

async function save(api: Api): Promise<Saved> {
  const bridge = api.saveDocument as ReturnType<typeof vi.fn>
  const count = bridge.mock.calls.length
  press('s')
  await waitFor(() => expect(bridge).toHaveBeenCalledTimes(count + 1))
  // Let the save finish: it marks the diagram as saved when the answer arrives.
  await act(async () => {})
  const request = bridge.mock.calls[count][0] as SaveDocumentRequest
  return { text: serializeDiagram(request.diagram), unsavedBefore: request.writeHub }
}

async function apply(api: Api, change: Change, from: Saved, unsaved = true): Promise<Saved> {
  await change()
  await act(async () => {})
  const after = await save(api)
  expect(after.text, 'the change reaches the file').not.toBe(from.text)
  expect(after.unsavedBefore, 'the change counts as unsaved').toBe(unsaved)
  return after
}

// Each change in turn is one step: undo takes them back one at a time, and redo brings them again.
export async function checkSteps(api: Api, changes: Change[], unsaved = true): Promise<void> {
  const states = [await save(api)]
  for (const change of changes) {
    states.push(await apply(api, change, states[states.length - 1], unsaved))
  }

  for (let i = changes.length - 1; i >= 0; i -= 1) {
    press('z')
    const undone = await save(api)
    expect(undone.text, `undo of step ${i + 1} gives back what was there`).toBe(states[i].text)
    expect(undone.unsavedBefore, 'an undo counts as unsaved').toBe(true)
  }
  for (let i = 1; i <= changes.length; i += 1) {
    press('z', { shiftKey: true })
    const redone = await save(api)
    expect(redone.text, `redo of step ${i} gives back the change`).toBe(states[i].text)
    expect(redone.unsavedBefore, 'a redo counts as unsaved').toBe(true)
  }
}

export async function checkUndo(api: Api, change: Change, gap?: Gap | SavedAtOnce): Promise<void> {
  if (!gap) return checkSteps(api, [change])
  if (gap === 'saved at once') return checkSteps(api, [change], false)
  const before = await save(api)
  await apply(api, change, before, gap === 'not undone yet')
  press('z')
  const undone = await save(api)
  expect(undone.text, 'undo covers this now: remove the gap mark').not.toBe(before.text)
}

// Something that leaves the file as it was takes no step: the undo after it takes back the change
// made before it.
export async function checkNoStep(
  api: Api,
  change: Change,
  nothing: Change,
  gap?: 'not undone yet'
): Promise<void> {
  const before = await save(api)
  const after = await apply(api, change, before)
  await nothing()
  await act(async () => {})
  expect((await save(api)).text, 'nothing changed in the file').toBe(after.text)

  press('z')
  const undone = await save(api)
  expect(undone.text, gap ? 'no step is taken now: remove the gap mark' : 'no step was taken').toBe(
    gap ? after.text : before.text
  )
}
