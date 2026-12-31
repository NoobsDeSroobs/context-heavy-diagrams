import { act, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { chord, measureElements, open, selectAll } from './undoFixtures'

beforeAll(measureElements)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// The key is let go a moment after the command ran, as a person does.
async function letGo(key: string): Promise<void> {
  fireEvent.keyUp(window, { key, ctrlKey: true })
  await act(() => new Promise((done) => setTimeout(done)))
}

describe('Reselect', () => {
  it('brings back a selection that was lost', async () => {
    const { container } = await open()
    const selected = (): number => container.querySelectorAll('.react-flow__node.selected').length

    selectAll()
    await letGo('a')
    await waitFor(() => expect(selected()).toBe(2))

    fireEvent.keyDown(window, { key: 'Escape' })
    await letGo('Escape')
    await waitFor(() => expect(selected()).toBe(0))

    chord('d', { shiftKey: true })
    await waitFor(() => expect(selected()).toBe(2))
  })
})
