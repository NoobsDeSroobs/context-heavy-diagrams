import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DiagramFile } from '@shared/diagram'
import { renderCanvas } from './canvasHarness'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const empty: DiagramFile = { version: 1, nodes: [], edges: [] }

const saved = {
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

const addEntity = async (container: HTMLElement, count: number): Promise<void> => {
  fireEvent.click(screen.getByRole('button', { name: 'Entity' }))
  await waitFor(() => expect(container.querySelectorAll('.entity-node')).toHaveLength(count))
}

// A save that does not answer until the test lets it.
async function saveOneEntity(editMeanwhile: boolean): Promise<ReturnType<typeof renderCanvas>> {
  let answer: (value: unknown) => void = () => {}
  const canvas = renderCanvas(empty, {
    saveDocument: vi.fn(() => new Promise((resolve) => (answer = resolve)))
  })
  await screen.findByRole('button', { name: 'Entity' })
  await addEntity(canvas.container, 1)
  fireEvent.keyDown(window, { key: 's', ctrlKey: true })
  await waitFor(() => expect(canvas.api.saveDocument).toHaveBeenCalledTimes(1))
  if (editMeanwhile) await addEntity(canvas.container, 2)
  answer(saved)
  await screen.findByText(/✓ Saved/)
  return canvas
}

describe('what is changed while a save is on its way', () => {
  it('is still unsaved when the save answers', async () => {
    const canvas = await saveOneEntity(true)
    await canvas.requestClose()
    expect(canvas.api.requestCloseDecision).toHaveBeenCalled()
  })

  it('and without such a change there is nothing left to save', async () => {
    const canvas = await saveOneEntity(false)
    await canvas.requestClose()
    expect(canvas.api.requestCloseDecision).not.toHaveBeenCalled()
  })
})
