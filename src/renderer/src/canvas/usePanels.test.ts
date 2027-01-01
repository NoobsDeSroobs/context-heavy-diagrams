import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CanvasApi } from './canvasApi'
import { usePanels } from './usePanels'

afterEach(cleanup)

const panels = (): ReturnType<typeof renderHook<ReturnType<typeof usePanels>, unknown>> => {
  const api = { rfInstance: { getNode: () => undefined }, currentPath: null }
  const setNoteShadows = vi.fn()
  const setDefaultEdgeStylePicker = vi.fn()
  return renderHook(() =>
    usePanels(api as unknown as CanvasApi, { setNoteShadows, setDefaultEdgeStylePicker })
  )
}

describe('what the dock holds', () => {
  it('is one panel or one note: opening another takes its place', () => {
    const { result } = panels()
    act(() => result.current.toggleStoriesPanel())
    act(() => result.current.openNotesPanel('a'))
    expect(result.current.storiesPanelOpen).toBe(false)
    expect(result.current.notesPanelNodeId).toBe('a')
    act(() => result.current.toggleLayerPanel())
    expect(result.current.notesPanelNodeId).toBeNull()
    expect(result.current.layerPanelOpen).toBe(true)
    act(() => result.current.toggleLayerPanel())
    expect(result.current.layerPanelOpen).toBe(false)
  })

  it('closing a panel that is not there leaves the one that is', () => {
    const { result } = panels()
    act(() => result.current.toggleHistoryPanel())
    act(() => {
      result.current.setDiagnosticsPanelOpen(false)
      result.current.setNotesPanelNodeId(null)
      result.current.handlePersonaChange('matrix')
    })
    expect(result.current.historyPanelOpen).toBe(true)
  })
})
