import { useCallback, useMemo, useState } from 'react'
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

type Panel =
  | 'diagnostics'
  | 'preferences'
  | 'layers'
  | 'stylePalette'
  | 'alignDistribute'
  | 'diagramSettings'
  | 'references'
  | 'changes'
  | 'stories'
  | 'history'

// What the dock holds: one panel, the note of one element, or nothing. A note undocked into a window
// of its own is not in the dock (see useNoteWindows).
type Dock = { panel: 'note'; nodeId: string } | { panel: Panel } | null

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
  // Opening a panel puts it in place of whatever was there. Preferences and Diagram settings are the
  // two tabs of one panel. Highlights and Legend are not in the dock: both float by the controls.
  const [dock, setDock] = useState<Dock>(null)
  const notesPanelNodeId = dock?.panel === 'note' ? dock.nodeId : null
  const isOpen = (panel: Panel): boolean => dock?.panel === panel
  // Which node the Layers panel points at — an "entity highlight," see DiagramContext's own comment
  // on this field. Session-only, reset on load.
  const [entityHighlightNodeId, setEntityHighlightNodeId] = useState<string | null>(null)
  // null means "not computed yet" (opening the Changes panel triggers the async reread), distinct
  // from an empty diff (no changes).
  const [changesDiff, setChangesDiff] = useState<ChangesSinceSave | null>(null)

  // A setter per panel. Saying a panel is closed leaves another one that is open alone.
  const setters = useMemo(() => {
    const setterFor =
      (panel: Panel): React.Dispatch<React.SetStateAction<boolean>> =>
      (value) =>
        setDock((current) => {
          const open = current?.panel === panel
          const next = typeof value === 'function' ? value(open) : value
          if (next === open) return current
          return next ? { panel } : null
        })
    return {
      diagnostics: setterFor('diagnostics'),
      preferences: setterFor('preferences'),
      layers: setterFor('layers'),
      stylePalette: setterFor('stylePalette'),
      alignDistribute: setterFor('alignDistribute'),
      diagramSettings: setterFor('diagramSettings'),
      references: setterFor('references'),
      changes: setterFor('changes'),
      stories: setterFor('stories'),
      history: setterFor('history')
    }
  }, [])
  const setNotesPanelNodeId = useCallback(
    (value: React.SetStateAction<string | null>) =>
      setDock((current) => {
        const noted = current?.panel === 'note' ? current.nodeId : null
        const next = typeof value === 'function' ? value(noted) : value
        if (next === noted) return current
        return next === null ? null : { panel: 'note', nodeId: next }
      }),
    []
  )
  // Persona switch (see ADR 0055) — akin to FreeCAD's workbench
  // switcher/Affinity's persona tabs: swaps the entire main view, not a
  // split or overlay. Render-only prototype for now (ThreatMatrixView),
  // purely to validate whether a mode swap like this feels right at all —
  // no data flows between personas yet, and diagram state (nodes/edges,
  // panels, etc.) is untouched underneath while 'matrix' is shown, same
  // as switching tabs never destroys the other tab's content.
  const [persona, setPersona] = useState<'diagram' | 'matrix'>('diagram')

  const openNotesPanel = useCallback(
    (nodeId: string) => {
      setDock({ panel: 'note', nodeId })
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

  const toggle = useCallback(
    (panel: Panel) => setDock((current) => (current?.panel === panel ? null : { panel })),
    []
  )
  const toggleDiagnosticsPanel = useCallback(() => toggle('diagnostics'), [toggle])
  const togglePreferencesPanel = useCallback(() => toggle('preferences'), [toggle])
  // Opens the panel (never closes it), for a menu item that points at a place in it.
  const showPreferencesPanel = useCallback(() => setDock({ panel: 'preferences' }), [])
  const toggleStylePalettePanel = useCallback(() => toggle('stylePalette'), [toggle])
  const toggleAlignDistributePanel = useCallback(() => toggle('alignDistribute'), [toggle])
  const toggleLayerPanel = useCallback(() => {
    setEntityHighlightNodeId(null)
    toggle('layers')
  }, [toggle])
  const toggleDiagramSettingsPanel = useCallback(() => toggle('diagramSettings'), [toggle])
  const showDiagramSettingsPanel = useCallback(() => setDock({ panel: 'diagramSettings' }), [])
  const toggleReferencesPanel = useCallback(() => toggle('references'), [toggle])
  const toggleStoriesPanel = useCallback(() => toggle('stories'), [toggle])
  const toggleHistoryPanel = useCallback(() => toggle('history'), [toggle])

  const toggleChangesPanelWith = useCallback((computeChangesDiff: () => void) => {
    setDock((current) => {
      if (current?.panel === 'changes') return null
      setChangesDiff(null)
      computeChangesDiff()
      return { panel: 'changes' }
    })
  }, [])

  // Persona switch. Switching to the Security Matrix closes the diagram-only panels so a stale
  // Layers/Diagnostics/etc. surface isn't left floating over a view whose menu no longer offers to
  // open it. Preferences and the history stay: both are valid in both personas.
  const handlePersonaChange = useCallback(
    (next: 'diagram' | 'matrix') => {
      setPersona(next)
      if (next === 'matrix') {
        setDock((current) =>
          current?.panel === 'preferences' || current?.panel === 'history' ? current : null
        )
        setDefaultEdgeStylePicker(null)
      }
    },
    [setDefaultEdgeStylePicker]
  )

  return {
    notesPanelNodeId,
    setNotesPanelNodeId,
    diagnosticsPanelOpen: isOpen('diagnostics'),
    setDiagnosticsPanelOpen: setters.diagnostics,
    preferencesPanelOpen: isOpen('preferences'),
    setPreferencesPanelOpen: setters.preferences,
    layerPanelOpen: isOpen('layers'),
    setLayerPanelOpen: setters.layers,
    entityHighlightNodeId,
    setEntityHighlightNodeId,
    stylePalettePanelOpen: isOpen('stylePalette'),
    setStylePalettePanelOpen: setters.stylePalette,
    alignDistributePanelOpen: isOpen('alignDistribute'),
    setAlignDistributePanelOpen: setters.alignDistribute,
    diagramSettingsPanelOpen: isOpen('diagramSettings'),
    setDiagramSettingsPanelOpen: setters.diagramSettings,
    referencesPanelOpen: isOpen('references'),
    setReferencesPanelOpen: setters.references,
    storiesPanelOpen: isOpen('stories'),
    setStoriesPanelOpen: setters.stories,
    changesPanelOpen: isOpen('changes'),
    setChangesPanelOpen: setters.changes,
    historyPanelOpen: isOpen('history'),
    setHistoryPanelOpen: setters.history,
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
