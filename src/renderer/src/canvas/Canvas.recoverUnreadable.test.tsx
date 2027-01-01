import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { renderCanvas } from './canvasHarness'
import { measureElements, twoEntities } from './undoFixtures'

beforeAll(measureElements)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// A window on a file that was cut off, with a copy of unsaved changes beside it.
function openDamaged(recover: boolean): {
  ask: ReturnType<typeof vi.fn>
  saveDocument: ReturnType<typeof vi.fn>
  deleteRecoverySnapshot: ReturnType<typeof vi.fn>
} {
  const ask = vi.fn(() => recover)
  vi.stubGlobal('confirm', ask)
  const saveDocument = vi.fn()
  const deleteRecoverySnapshot = vi.fn()
  renderCanvas(twoEntities(), {
    saveDocument,
    deleteRecoverySnapshot,
    openDiagramAtPath: vi.fn().mockRejectedValue(new Error('Unexpected end of JSON input')),
    checkRecoveryForPath: vi.fn().mockResolvedValue({
      diagram: twoEntities(),
      noteDrafts: {},
      unreadable: { savedAt: 0, stamp: '7:7' }
    })
  })
  return { ask, saveDocument, deleteRecoverySnapshot }
}

describe('a file that does not open', () => {
  it('gives the copy back, and saves against the damaged file', async () => {
    const { saveDocument } = openDamaged(true)
    await screen.findByText('Billing')
    fireEvent.keyDown(window, { key: 's', ctrlKey: true })
    await waitFor(() => expect(saveDocument).toHaveBeenCalled())
    expect(saveDocument.mock.calls[0][0].expectedHubStamp).toBe('7:7')
  })

  it('keeps the copy when it is declined', async () => {
    const { ask, deleteRecoverySnapshot } = openDamaged(false)
    await waitFor(() => expect(ask).toHaveBeenCalled())
    expect(screen.queryByText('Billing')).toBeNull()
    expect(deleteRecoverySnapshot).not.toHaveBeenCalled()
  })
})
