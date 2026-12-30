import { useCallback, useState } from 'react'
import type { LegendEntry } from '@shared/diagram'
import type { CanvasApi } from '../canvas/canvasApi'
import { useDiagramField } from '../canvas/useDiagramField'
import { newNodeId } from '../canvas/nodeFields'

export interface LegendState {
  legend: LegendEntry[]
  setLegend: React.Dispatch<React.SetStateAction<LegendEntry[]>>
  legendPanelOpen: boolean
  setLegendPanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  addLegendEntry: (entry: Omit<LegendEntry, 'id'>) => void
  updateLegendEntry: (id: string, patch: Partial<Omit<LegendEntry, 'id'>>) => void
  removeLegendEntry: (id: string) => void
  toggleLegendPanel: () => void
}

export function useLegend({ store, markDirty }: CanvasApi): LegendState {
  // Legend catalog (ADR 0033) — same file-scoped, persisted
  // treatment as highlights. Unlike highlights, there's no per-entry
  // enabled state; the whole panel's shown/hidden state below is what's
  // session-local instead.
  const [legend, setLegend] = useDiagramField(store, 'legend')
  const [legendPanelOpen, setLegendPanelOpen] = useState(false)

  // Legend CRUD — no uniqueness constraint (unlike highlights, two entries
  // can legitimately look identical, e.g. two red dots explaining two
  // different unrelated conventions) and no undo/redo integration, same
  // treatment as the highlight catalog.
  const addLegendEntry = useCallback(
    (entry: Omit<LegendEntry, 'id'>) => {
      setLegend((prev) => [...prev, { ...entry, id: newNodeId('legend') }])
      markDirty()
    },
    [setLegend, markDirty]
  )

  const updateLegendEntry = useCallback(
    (id: string, patch: Partial<Omit<LegendEntry, 'id'>>) => {
      setLegend((prev) => prev.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)))
      markDirty()
    },
    [setLegend, markDirty]
  )

  const removeLegendEntry = useCallback(
    (id: string) => {
      setLegend((prev) => prev.filter((entry) => entry.id !== id))
      markDirty()
    },
    [setLegend, markDirty]
  )

  const toggleLegendPanel = useCallback(() => {
    setLegendPanelOpen((open) => !open)
  }, [])

  return {
    legend,
    setLegend,
    legendPanelOpen,
    setLegendPanelOpen,
    addLegendEntry,
    updateLegendEntry,
    removeLegendEntry,
    toggleLegendPanel
  }
}
