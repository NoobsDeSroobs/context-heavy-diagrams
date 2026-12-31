import { useCallback, useState } from 'react'
import type { ChangesSinceSave } from '@shared/document/changesSinceSave'
import type { NoteShadow } from '@shared/document/documentSave'
import { newNoteShadow } from '@shared/document/documentSave'
import type { CanvasApi } from './canvasApi'

export interface PanelsState {
  notesPanelNodeId: string | null
  setNotesPanelNodeId: React.Dispatch<React.SetStateAction<string | null>>
  diagnosticsPanelOpen: boolean
  setDiagnosticsPanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  preferencesPanelOpen: boolean
  setPreferencesPanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  layerPanelOpen: boolean
  setLayerPanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  entityHighlightNodeId: string | null
  setEntityHighlightNodeId: React.Dispatch<React.SetStateAction<string | null>>
  stylePalettePanelOpen: boolean
  setStylePalettePanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  alignDistributePanelOpen: boolean
  setAlignDistributePanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  diagramSettingsPanelOpen: boolean
  setDiagramSettingsPanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  referencesPanelOpen: boolean
  setReferencesPanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  storiesPanelOpen: boolean
  setStoriesPanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  changesPanelOpen: boolean
  setChangesPanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  historyPanelOpen: boolean
  setHistoryPanelOpen: React.Dispatch<React.SetStateAction<boolean>>
  changesDiff: ChangesSinceSave | null
  setChangesDiff: React.Dispatch<React.SetStateAction<ChangesSinceSave | null>>
  persona: 'diagram' | 'matrix'
  openNotesPanel: (nodeId: string) => void
  toggleDiagnosticsPanel: () => void
  togglePreferencesPanel: () => void
  showPreferencesPanel: () => void
  toggleStylePalettePanel: () => void
  toggleAlignDistributePanel: () => void
  toggleLayerPanel: () => void
  toggleDiagramSettingsPanel: () => void
  // Opens the panel on the Diagram settings tab (never closes it), for the other tab's header.
  showDiagramSettingsPanel: () => void
  toggleReferencesPanel: () => void
  toggleStoriesPanel: () => void
  toggleHistoryPanel: () => void
  toggleChangesPanelWith: (computeChangesDiff: () => void) => void
  handlePersonaChange: (next: 'diagram' | 'matrix') => void
}

// Which dock panel is open, and the persona (diagram or Security Matrix). The Changes panel's
// diff reads the whole diagram, so the canvas computes it and passes the function to
// toggleChangesPanelWith.
export function usePanels(
  { rfInstance, currentPath }: CanvasApi,
  {
    setNoteShadows,
    setDefaultEdgeStylePicker
  }: {
    setNoteShadows: React.Dispatch<React.SetStateAction<Record<string, NoteShadow>>>
    setDefaultEdgeStylePicker: React.Dispatch<React.SetStateAction<DOMRect | null>>
  }
): PanelsState {
  const [diagnosticsPanelOpen, setDiagnosticsPanelOpen] = useState(false)
  const [preferencesPanelOpen, setPreferencesPanelOpen] = useState(false)
  const [stylePalettePanelOpen, setStylePalettePanelOpen] = useState(false)
  const [alignDistributePanelOpen, setAlignDistributePanelOpen] = useState(false)
  const [diagramSettingsPanelOpen, setDiagramSettingsPanelOpen] = useState(false)
  const [notesPanelNodeId, setNotesPanelNodeId] = useState<string | null>(null)
  // Layer panel — same UtilityDock family as
  // Highlights/Required tags/Diagnostics. No catalog of its own: it reads
  // straight off `nodes`' own zIndex, there's nothing separate to persist.
  const [layerPanelOpen, setLayerPanelOpen] = useState(false)
  // Which node the panel currently points at — an "entity highlight," see
  // DiagramContext's own comment on this field. Session-only, reset on load.
  const [entityHighlightNodeId, setEntityHighlightNodeId] = useState<string | null>(null)
  // Reference images. `referencesPanelOpen` is the
  // diagram-wide inventory View (same UtilityDock family as Layers).
  const [referencesPanelOpen, setReferencesPanelOpen] = useState(false)
  // "Changes since last save" — v1 scope, nodes/edges
  // only. null means "not computed yet" (opening the panel triggers the
  // async reread), distinct from an empty diff (no changes).
  const [changesPanelOpen, setChangesPanelOpen] = useState(false)
  // The stories panel (ADR 0194): the right-hand dock, one of the family.
  const [storiesPanelOpen, setStoriesPanelOpen] = useState(false)
  const [changesDiff, setChangesDiff] = useState<ChangesSinceSave | null>(null)
  // The undo history and its locked versions: stays open across the personas, which share it.
  const [historyPanelOpen, setHistoryPanelOpen] = useState(false)
  // Persona switch (see ADR 0055) — akin to FreeCAD's workbench
  // switcher/Affinity's persona tabs: swaps the entire main view, not a
  // split or overlay. Render-only prototype for now (ThreatMatrixView),
  // purely to validate whether a mode swap like this feels right at all —
  // no data flows between personas yet, and diagram state (nodes/edges,
  // panels, etc.) is untouched underneath while 'matrix' is shown, same
  // as switching tabs never destroys the other tab's content.
  const [persona, setPersona] = useState<'diagram' | 'matrix'>('diagram')

  // The utility dock shows one surface at a time: opening any panel in the family closes
  // the others, so each toggle names every sibling. The repetition is deliberate and low-risk, not
  // worth a generic exclusive-panel abstraction. Highlights and Legend are not in this family: both
  // are floating popups near the bottom-left <Controls>, independent of the dock. Required tags and
  // line bend presets are collapsible sections of the Diagram settings tab, and Preferences is the
  // tab beside it: the two are one panel, so each toggle names the other state and the tabs switch
  // by opening the other one.
  const openNotesPanel = useCallback(
    (nodeId: string) => {
      setHistoryPanelOpen(false)
      setDiagnosticsPanelOpen(false)
      setPreferencesPanelOpen(false)
      setLayerPanelOpen(false)
      setStylePalettePanelOpen(false)
      setAlignDistributePanelOpen(false)
      setDiagramSettingsPanelOpen(false)
      setReferencesPanelOpen(false)
      setChangesPanelOpen(false)
      setStoriesPanelOpen(false)
      setNotesPanelNodeId(nodeId)
      // With no existing file (or nothing saved yet to resolve one against), the shadow is seeded
      // synchronously here, not in the effect below: nothing asynchronous happens in this branch.
      // The functional-updater guard (no closure read of noteShadows) keeps this callback's
      // identity stable however often noteShadows changes (every keystroke while editing), which
      // matters because it goes through DiagramContext's memoized value.
      // Reads the node off the React Flow instance, not a closed-over `nodes`, for the same
      // stability reason, as in openReferencesFor.
      const node = rfInstance.getNode(nodeId)
      const existingPath = typeof node?.data?.notes === 'string' ? node.data.notes : undefined
      if (!existingPath || !currentPath) {
        setNoteShadows((prev) =>
          nodeId in prev ? prev : { ...prev, [nodeId]: newNoteShadow(nodeId) }
        )
      }
    },
    [rfInstance, currentPath, setNoteShadows]
  )

  const toggleDiagnosticsPanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setStoriesPanelOpen(false)
    setPreferencesPanelOpen(false)
    setLayerPanelOpen(false)
    setStylePalettePanelOpen(false)
    setAlignDistributePanelOpen(false)
    setDiagramSettingsPanelOpen(false)
    setReferencesPanelOpen(false)
    setChangesPanelOpen(false)
    setDiagnosticsPanelOpen((open) => !open)
  }, [])

  const togglePreferencesPanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setStoriesPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setLayerPanelOpen(false)
    setStylePalettePanelOpen(false)
    setAlignDistributePanelOpen(false)
    setDiagramSettingsPanelOpen(false)
    setReferencesPanelOpen(false)
    setChangesPanelOpen(false)
    setPreferencesPanelOpen((open) => !open)
  }, [])

  // Opens the panel (never closes it), for a menu item that points at a place in it.
  const showPreferencesPanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setStoriesPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setLayerPanelOpen(false)
    setStylePalettePanelOpen(false)
    setAlignDistributePanelOpen(false)
    setDiagramSettingsPanelOpen(false)
    setReferencesPanelOpen(false)
    setChangesPanelOpen(false)
    setPreferencesPanelOpen(true)
  }, [])

  const toggleStylePalettePanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setStoriesPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setPreferencesPanelOpen(false)
    setLayerPanelOpen(false)
    setAlignDistributePanelOpen(false)
    setDiagramSettingsPanelOpen(false)
    setReferencesPanelOpen(false)
    setChangesPanelOpen(false)
    setStylePalettePanelOpen((open) => !open)
  }, [])

  const toggleAlignDistributePanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setStoriesPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setPreferencesPanelOpen(false)
    setLayerPanelOpen(false)
    setStylePalettePanelOpen(false)
    setDiagramSettingsPanelOpen(false)
    setReferencesPanelOpen(false)
    setChangesPanelOpen(false)
    setAlignDistributePanelOpen((open) => !open)
  }, [])

  const toggleLayerPanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setStoriesPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setPreferencesPanelOpen(false)
    setStylePalettePanelOpen(false)
    setAlignDistributePanelOpen(false)
    setDiagramSettingsPanelOpen(false)
    setEntityHighlightNodeId(null)
    setReferencesPanelOpen(false)
    setChangesPanelOpen(false)
    setLayerPanelOpen((open) => !open)
  }, [])

  const toggleDiagramSettingsPanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setStoriesPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setPreferencesPanelOpen(false)
    setLayerPanelOpen(false)
    setStylePalettePanelOpen(false)
    setAlignDistributePanelOpen(false)
    setReferencesPanelOpen(false)
    setChangesPanelOpen(false)
    setDiagramSettingsPanelOpen((open) => !open)
  }, [])

  const showDiagramSettingsPanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setStoriesPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setPreferencesPanelOpen(false)
    setLayerPanelOpen(false)
    setStylePalettePanelOpen(false)
    setAlignDistributePanelOpen(false)
    setReferencesPanelOpen(false)
    setChangesPanelOpen(false)
    setDiagramSettingsPanelOpen(true)
  }, [])

  const toggleReferencesPanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setStoriesPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setPreferencesPanelOpen(false)
    setLayerPanelOpen(false)
    setStylePalettePanelOpen(false)
    setAlignDistributePanelOpen(false)
    setDiagramSettingsPanelOpen(false)
    setChangesPanelOpen(false)
    setReferencesPanelOpen((open) => !open)
  }, [])

  const toggleStoriesPanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setPreferencesPanelOpen(false)
    setLayerPanelOpen(false)
    setStylePalettePanelOpen(false)
    setAlignDistributePanelOpen(false)
    setDiagramSettingsPanelOpen(false)
    setReferencesPanelOpen(false)
    setChangesPanelOpen(false)
    setStoriesPanelOpen((open) => !open)
  }, [])

  const toggleHistoryPanel = useCallback(() => {
    setNotesPanelNodeId(null)
    setStoriesPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setPreferencesPanelOpen(false)
    setLayerPanelOpen(false)
    setStylePalettePanelOpen(false)
    setAlignDistributePanelOpen(false)
    setDiagramSettingsPanelOpen(false)
    setReferencesPanelOpen(false)
    setChangesPanelOpen(false)
    setHistoryPanelOpen((open) => !open)
  }, [])

  const toggleChangesPanelWith = useCallback((computeChangesDiff: () => void) => {
    setNotesPanelNodeId(null)
    setHistoryPanelOpen(false)
    setStoriesPanelOpen(false)
    setDiagnosticsPanelOpen(false)
    setPreferencesPanelOpen(false)
    setLayerPanelOpen(false)
    setStylePalettePanelOpen(false)
    setAlignDistributePanelOpen(false)
    setDiagramSettingsPanelOpen(false)
    setReferencesPanelOpen(false)
    setChangesPanelOpen((open) => {
      const next = !open
      if (next) {
        setChangesDiff(null)
        computeChangesDiff()
      }
      return next
    })
  }, [])

  // Persona switch. Switching to the Security Matrix closes the
  // diagram-only utility-dock panels so a stale Layers/Diagnostics/etc.
  // surface isn't left floating over a view whose menu no longer offers to
  // open it. Preferences stays — it's global, valid in both personas.
  const handlePersonaChange = useCallback(
    (next: 'diagram' | 'matrix') => {
      setPersona(next)
      if (next === 'matrix') {
        setNotesPanelNodeId(null)
        setStoriesPanelOpen(false)
        setDiagnosticsPanelOpen(false)
        setLayerPanelOpen(false)
        setStylePalettePanelOpen(false)
        setAlignDistributePanelOpen(false)
        setDiagramSettingsPanelOpen(false)
        setReferencesPanelOpen(false)
        setChangesPanelOpen(false)
        setDefaultEdgeStylePicker(null)
      }
    },
    [setDefaultEdgeStylePicker]
  )

  return {
    notesPanelNodeId,
    setNotesPanelNodeId,
    diagnosticsPanelOpen,
    setDiagnosticsPanelOpen,
    preferencesPanelOpen,
    setPreferencesPanelOpen,
    layerPanelOpen,
    setLayerPanelOpen,
    entityHighlightNodeId,
    setEntityHighlightNodeId,
    stylePalettePanelOpen,
    setStylePalettePanelOpen,
    alignDistributePanelOpen,
    setAlignDistributePanelOpen,
    diagramSettingsPanelOpen,
    setDiagramSettingsPanelOpen,
    referencesPanelOpen,
    setReferencesPanelOpen,
    storiesPanelOpen,
    setStoriesPanelOpen,
    changesPanelOpen,
    setChangesPanelOpen,
    historyPanelOpen,
    setHistoryPanelOpen,
    changesDiff,
    setChangesDiff,
    persona,
    openNotesPanel,
    toggleDiagnosticsPanel,
    togglePreferencesPanel,
    showPreferencesPanel,
    toggleStylePalettePanel,
    toggleAlignDistributePanel,
    toggleLayerPanel,
    toggleDiagramSettingsPanel,
    showDiagramSettingsPanel,
    toggleReferencesPanel,
    toggleStoriesPanel,
    toggleHistoryPanel,
    toggleChangesPanelWith,
    handlePersonaChange
  }
}
