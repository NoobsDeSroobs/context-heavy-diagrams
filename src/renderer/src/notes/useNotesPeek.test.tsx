import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useNotesPeek } from './useNotesPeek'

describe('useNotesPeek', () => {
  it('keeps the same bindings object while the peek changes', () => {
    const { result } = renderHook(() => useNotesPeek())
    const first = result.current.bindings
    // A key press re-renders the hook's owner; the object that goes into DiagramContext must not change.
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true }))
    })
    expect(result.current.bindings).toBe(first)
  })
})
