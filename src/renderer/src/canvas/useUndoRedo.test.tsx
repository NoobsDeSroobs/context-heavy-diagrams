import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDiagramStore } from './diagramStore'
import { useUndoRedo } from './useUndoRedo'

afterEach(() => vi.useRealTimers())

describe('undo of a setting of the diagram', () => {
  it('names what changed, for a few seconds', async () => {
    vi.useFakeTimers()
    const store = createDiagramStore()
    store.set('legend', [{ id: 'l', kind: 'entity', label: 'ours', color: '#f00' }])
    await Promise.resolve()
    const show = vi.fn()
    const { result } = renderHook(() =>
      useUndoRedo(
        store,
        new Set(),
        () => [],
        show,
        () => []
      )
    )

    act(() => result.current.undo())
    expect(result.current.message).toBe('Undo changed the legend.')
    act(() => vi.advanceTimersByTime(4000))
    expect(result.current.message).toBeNull()
  })

  it('says nothing when the change can be seen', async () => {
    const store = createDiagramStore()
    store.set('fontFamily', 'serif')
    await Promise.resolve()
    const { result } = renderHook(() =>
      useUndoRedo(
        store,
        new Set(),
        () => [],
        vi.fn(),
        () => []
      )
    )

    act(() => result.current.undo())
    expect(result.current.message).toBeNull()
  })
})
