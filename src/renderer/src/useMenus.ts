import type { Edge, Node } from '@xyflow/react'
import { AI_INSTRUCTIONS } from '@shared/ai/aiInstructions'
import { summarizeAiFolderResult } from '@shared/ai/aiFolderResult'
import { showAlert } from './ui/alerts'
import { createMetamodel } from './conformance/createMetamodel'
import { acceleratorFor } from './commands'
import type { MenuBarItem, MenuBarMenu } from './MenuBar'
import { buildPaletteActions, type ExtraPaletteAction, type PaletteAction } from './paletteActions'
import type { AppPreferences } from './preferences/preferences'
import { BETA_FEATURES } from '@shared/features/features'
import { BETA_FEATURES_ANCHOR } from './preferences/betaFeaturesAnchor'
import { recentMenuEntries } from '@shared/preferences/starredDiagrams'

// What the menus need from the canvas: values to label and disable items by, and the handlers
// they run. Every item reuses an existing handler unchanged — the menus are a way to reach
// actions, not a set of actions.
export interface MenuInputs {
  preferences: Pick<
    AppPreferences,
    'recentDiagrams' | 'recentDiagramsLimit' | 'starredDiagrams' | 'aiFeaturesEnabled'
  >
  currentPath: string | null
  isDiagramPersona: boolean
  nodes: Node[]
  selectedNodes: Node[]
  selectedEdges: Edge[]
  canUndo: boolean
  canRedo: boolean
  diagnosticsCount: number
  referenceCount: number
  fitView: () => void
  handleNew: () => void
  handleOpen: () => Promise<void>
  handleOpenRecent: (path: string) => Promise<void>
  handleClearRecent: () => void
  handleToggleStar: (path: string) => void
  handleSave: () => Promise<void>
  handleSaveAs: () => Promise<void>
  handleReload: () => Promise<void>
  handleClose: () => void
  setExportDialogFormat: (format: 'png' | 'svg') => void
  onExportDrawio: () => void
  onExportHtml: () => void
  undo: () => void
  redo: () => void
  cutSelection: () => void
  copySelection: () => void
  pasteFromClipboard: () => void
  duplicateSelected: () => void
  selectAll: () => void
  canReselect: boolean
  reselect: () => void
  reverseEdges: (ids: string[]) => void
  toggleStyleBrush: () => void
  pasteStyleToSelection: () => void
  toggleSearchOverlay: () => void
  toggleAlignDistributePanel: () => void
  tidySelected: () => void
  toggleDiagnosticsPanel: () => void
  toggleChangesPanel: () => void
  reviewDiskChanges: () => void
  openRevisionDialog: () => void
  compareWithHistoryStep: () => void
  toggleLayerPanel: () => void
  toggleReferencesPanel: () => void
  toggleStoriesPanel: () => void
  toggleHistoryPanel: () => void
  presentStory: () => void
  // Whether a story with at least one step can be presented now (ADR 0194).
  hasStoryToPresent: boolean
  toggleStylePalettePanel: () => void
  toggleEdgeAnimation: () => void
  // Whether animated edges move now, which is what the menu item's check mark shows.
  edgeAnimationOn: boolean
  toggleMinimap: () => void
  // Marks the edges that cross a container's border with a gate, for this session.
  toggleCrossings: () => void
  // Whether the zoom buttons are in the corner panel, which is what the item's check mark shows.
  toggleZoomControls: () => void
  zoomControlsOn: boolean
  crossingsOn: boolean
  // Whether the minimap is drawn, which is what the menu item's check mark shows.
  minimapOn: boolean
  toggleDiagramSettingsPanel: () => void
  togglePreferencesPanel: () => void
  setCommandPaletteOpen: (open: boolean) => void
  setShortcutsDialogOpen: (open: boolean) => void
  setGlossaryDialogOpen: (open: boolean) => void
  setDebugLogDialogOpen: (open: boolean) => void
  setMcpDialogOpen: (open: boolean) => void
  setAboutDialogOpen: (open: boolean) => void
  setRemoveDataDialogOpen: (open: boolean) => void
  // Opens the Preferences panel (without toggling it shut).
  showPreferencesPanel: () => void
}

// Top menu bar — File/Edit/View/AI/Help, and the command palette built from
// it. Mode-aware: the Security Matrix persona is still a render-only prototype with no
// Canvas-level actions (its controls live inside ThreatMatrixView), so "matrix" just hides what
// doesn't apply: the Edit menu, the diagram-specific View panels and the exports. File basics,
// Preferences and About are shared. Matrix-specific menus come back once the matrix has persisted
// state to act on.
//
// Named use* only so the React lint accepts ref-backed event handlers being passed in; it holds no
// state.
export function useMenus(inputs: MenuInputs): {
  menus: MenuBarMenu[]
  paletteActions: PaletteAction[]
} {
  const {
    preferences,
    currentPath,
    isDiagramPersona,
    nodes,
    selectedNodes,
    selectedEdges,
    canUndo,
    canRedo,
    diagnosticsCount,
    referenceCount,
    fitView,
    handleNew,
    handleOpen,
    handleOpenRecent,
    handleClearRecent,
    handleToggleStar,
    handleSave,
    handleSaveAs,
    handleReload,
    handleClose,
    setExportDialogFormat,
    onExportDrawio,
    onExportHtml,
    undo,
    redo,
    cutSelection,
    copySelection,
    pasteFromClipboard,
    duplicateSelected,
    selectAll,
    canReselect,
    reselect,
    reverseEdges,
    toggleStyleBrush,
    pasteStyleToSelection,
    toggleSearchOverlay,
    toggleAlignDistributePanel,
    tidySelected,
    toggleDiagnosticsPanel,
    toggleChangesPanel,
    reviewDiskChanges,
    openRevisionDialog,
    compareWithHistoryStep,
    toggleLayerPanel,
    toggleReferencesPanel,
    toggleStoriesPanel,
    toggleHistoryPanel,
    presentStory,
    hasStoryToPresent,
    toggleStylePalettePanel,
    toggleEdgeAnimation,
    edgeAnimationOn,
    toggleMinimap,
    minimapOn,
    toggleCrossings,
    crossingsOn,
    toggleZoomControls,
    zoomControlsOn,
    toggleDiagramSettingsPanel,
    togglePreferencesPanel,
    setCommandPaletteOpen,
    setShortcutsDialogOpen,
    setGlossaryDialogOpen,
    setDebugLogDialogOpen,
    setMcpDialogOpen,
    setAboutDialogOpen,
    setRemoveDataDialogOpen,
    showPreferencesPanel
  } = inputs
  const hasSelectedNodes = selectedNodes.length > 0

  // Opens Preferences and brings the list of beta features into view once the panel has drawn.
  const showBetaFeatures = (): void => {
    showPreferencesPanel()
    requestAnimationFrame(() =>
      document.getElementById(BETA_FEATURES_ANCHOR)?.scrollIntoView({ block: 'start' })
    )
  }

  // File -> Recent Diagrams submenu — labelled with the last two path
  // segments (…/parent/name.chd), enough to tell two same-named diagrams in
  // different folders apart without the full path. Empty list -> the parent
  // item is present but disabled, so its absence never reads as a bug.
  // Sliced here too, not just in normalizePreferences — lowering the limit
  // in Preferences should shorten the menu immediately, before the next
  // full preferences reload normalizes the stored list.
  const { starred, recent: recentDiagrams } = recentMenuEntries(
    preferences.recentDiagrams,
    preferences.starredDiagrams,
    preferences.recentDiagramsLimit
  )
  const recentEntry = (path: string, on: boolean, first = false): MenuBarItem => ({
    label: path.split(/[\\/]/).slice(-2).join('/') || path,
    title: path,
    disabled: path === currentPath,
    separatorBefore: first,
    star: { on, onToggle: () => handleToggleStar(path) },
    onSelect: () => handleOpenRecent(path)
  })
  const recentDiagramsItem: MenuBarItem =
    recentDiagrams.length === 0 && starred.length === 0
      ? { label: 'Recent Diagrams', disabled: true }
      : {
          label: 'Recent Diagrams',
          notInPalette: true,
          submenu: [
            ...starred.map((path) => recentEntry(path, true)),
            ...recentDiagrams.map((path, i) =>
              recentEntry(path, false, i === 0 && starred.length > 0)
            ),
            { label: 'Clear Recent', separatorBefore: true, onSelect: handleClearRecent }
          ]
        }

  const preferencesItem: MenuBarItem = { label: 'Preferences', onSelect: togglePreferencesPanel }
  // Its own window (ADR 0188); the same for every diagram, so it is on the menu with or without one.
  const iconPacksItem: MenuBarItem = {
    label: 'Icon packs…',
    onSelect: () => void window.api.openIconPackManager()
  }

  // Menu groups are marked off by a line: open and create, then save and export, then
  // the open file itself.
  const fileMenu: MenuBarMenu = {
    label: 'File',
    items: [
      {
        label: 'New',
        submenu: [
          { label: 'Diagram', accelerator: acceleratorFor('file.new'), onSelect: handleNew },
          { label: 'Diagram metamodel…', onSelect: () => void createMetamodel() }
        ]
      },
      { label: 'Open…', accelerator: acceleratorFor('file.open'), onSelect: handleOpen },
      recentDiagramsItem,
      {
        label: 'Save',
        separatorBefore: true,
        accelerator: acceleratorFor('file.save'),
        onSelect: handleSave
      },
      { label: 'Save As…', accelerator: acceleratorFor('file.saveAs'), onSelect: handleSaveAs },
      // Diagram-only for now — a "export the matrix as PNG" may make sense
      // later but isn't built.
      ...(isDiagramPersona
        ? [
            {
              label: 'Export',
              submenu: [
                {
                  label: 'PNG…',
                  disabled: nodes.length === 0,
                  onSelect: () => setExportDialogFormat('png')
                },
                {
                  label: 'SVG…',
                  disabled: nodes.length === 0,
                  onSelect: () => setExportDialogFormat('svg')
                },
                {
                  label: 'draw.io…',
                  disabled: nodes.length === 0,
                  onSelect: onExportDrawio
                },
                {
                  label: 'HTML page…',
                  disabled: nodes.length === 0,
                  onSelect: onExportHtml
                }
              ]
            }
          ]
        : []),
      { label: 'Reload', separatorBefore: true, disabled: !currentPath, onSelect: handleReload },
      {
        label: 'Show in Folder',
        disabled: !currentPath,
        onSelect: () => currentPath && void window.api.showDiagramInFolder(currentPath)
      },
      { label: 'Close', accelerator: acceleratorFor('file.close'), onSelect: handleClose }
    ]
  }

  const editMenu: MenuBarMenu = {
    label: 'Edit',
    items: [
      {
        label: 'Undo',
        accelerator: acceleratorFor('edit.undo'),
        disabled: !canUndo,
        onSelect: undo
      },
      {
        label: 'Redo',
        accelerator: acceleratorFor('edit.redo'),
        disabled: !canRedo,
        onSelect: redo
      },
      { label: 'History…', onSelect: toggleHistoryPanel },
      {
        label: 'Cut',
        separatorBefore: true,
        accelerator: acceleratorFor('edit.cut'),
        disabled: !hasSelectedNodes,
        onSelect: cutSelection
      },
      {
        label: 'Copy',
        accelerator: acceleratorFor('edit.copy'),
        disabled: !hasSelectedNodes,
        onSelect: copySelection
      },
      // Not disabled on an empty/invalid clipboard — same silent no-op
      // as the keyboard shortcut, avoids a synchronous clipboard read on
      // every render just to compute this menu's enabled state.
      { label: 'Paste', accelerator: acceleratorFor('edit.paste'), onSelect: pasteFromClipboard },
      {
        label: 'Reselect',
        separatorBefore: true,
        accelerator: acceleratorFor('selection.reselect'),
        disabled: !canReselect,
        onSelect: reselect
      },
      {
        label: 'Align / Distribute…',
        separatorBefore: true,
        disabled: selectedNodes.length < 2,
        onSelect: toggleAlignDistributePanel
      },
      {
        label: 'Tidy up by connections',
        accelerator: acceleratorFor('selection.tidyUp'),
        disabled: selectedNodes.length < 2,
        onSelect: () => tidySelected()
      },
      {
        // Reaches the same action as the edge context menu's "Reverse
        // direction", for a selection made by box-select or
        // "Select all edges" where a right-click on one edge isn't the
        // natural gesture.
        label:
          selectedEdges.length > 1
            ? `Reverse edge direction (${selectedEdges.length})`
            : 'Reverse edge direction',
        disabled: selectedEdges.length === 0,
        onSelect: () => reverseEdges(selectedEdges.map((e) => e.id))
      }
    ]
  }

  const commandPaletteItem: MenuBarItem = {
    label: 'Command palette…',
    accelerator: acceleratorFor('view.commandPalette'),
    onSelect: () => setCommandPaletteOpen(true)
  }

  const animateEdgesItem: MenuBarItem = {
    label: 'Animate edges',
    checked: edgeAnimationOn,
    accelerator: acceleratorFor('view.toggleEdgeAnimation'),
    title:
      'Turn the movement of animated edges on or off. Off, hold Ctrl (Cmd) over an edge to see it move',
    onSelect: toggleEdgeAnimation
  }

  const minimapItem: MenuBarItem = {
    label: 'Minimap',
    checked: minimapOn,
    title: 'Show or hide the overview in the corner of the canvas',
    onSelect: toggleMinimap
  }

  const zoomControlsItem: MenuBarItem = {
    label: 'Zoom controls',
    checked: zoomControlsOn,
    title:
      'Show the zoom in and zoom out buttons in the corner panel. The wheel, a trackpad and the keyboard zoom without them',
    onSelect: toggleZoomControls
  }

  const crossingsItem: MenuBarItem = {
    label: 'Mark crossings',
    checked: crossingsOn,
    title:
      'Mark each edge that goes through the border of a container with a gate. Hold Ctrl (Cmd) over an edge to see which containers it goes between. For this session only',
    onSelect: toggleCrossings
  }

  const viewMenu: MenuBarMenu = {
    label: 'View',
    items: isDiagramPersona
      ? [
          commandPaletteItem,
          {
            label: `Diagnostics${diagnosticsCount > 0 ? ` (${diagnosticsCount})` : ''}`,
            separatorBefore: true,
            onSelect: toggleDiagnosticsPanel
          },
          {
            label: 'Changes',
            submenu: [
              {
                label: 'Changes since last save…',
                accelerator: acceleratorFor('view.changesSinceLastSave'),
                onSelect: toggleChangesPanel
              },
              {
                label: 'Review changes on disk',
                disabled: currentPath === null,
                onSelect: reviewDiskChanges
              },
              {
                label: 'Compare with git revision…',
                disabled: currentPath === null,
                onSelect: openRevisionDialog
              },
              {
                label: 'Compare with a history step…',
                // With nothing to undo or redo there is only the one version.
                disabled: !canUndo && !canRedo,
                onSelect: compareWithHistoryStep
              }
            ]
          },
          { label: 'Layers', onSelect: toggleLayerPanel },
          { label: 'Stories', onSelect: toggleStoriesPanel },
          {
            label: 'Present story',
            accelerator: acceleratorFor('view.present'),
            disabled: !hasStoryToPresent,
            onSelect: presentStory
          },
          {
            label: `References${referenceCount > 0 ? ` (${referenceCount})` : ''}`,
            onSelect: toggleReferencesPanel
          },
          { label: 'Style Palette', onSelect: toggleStylePalettePanel },
          iconPacksItem,
          // What the canvas shows, as switches: they are the person's, not the diagram's.
          {
            label: 'Display',
            separatorBefore: true,
            submenu: [animateEdgesItem, minimapItem, zoomControlsItem, crossingsItem]
          },
          {
            label: 'Diagram settings',
            separatorBefore: true,
            onSelect: toggleDiagramSettingsPanel
          },
          preferencesItem
        ]
      : [
          commandPaletteItem,
          { ...animateEdgesItem, separatorBefore: true },
          iconPacksItem,
          { ...preferencesItem, separatorBefore: true }
        ]
  }

  const helpMenu: MenuBarMenu = {
    label: 'Help',
    items: [
      { label: 'Keyboard shortcuts…', onSelect: () => setShortcutsDialogOpen(true) },
      { label: 'Glossary…', onSelect: () => setGlossaryDialogOpen(true) },
      // Only while the release has a beta: a way to the list in Preferences, not a second place
      // to switch them.
      ...(BETA_FEATURES.length > 0
        ? [{ label: 'Beta features…', onSelect: showBetaFeatures }]
        : []),
      {
        label: 'Debug log…',
        title: 'Warnings and errors since the app started, with what to do about them',
        onSelect: () => setDebugLogDialogOpen(true)
      },
      {
        label: 'Remove all app data…',
        title: 'Delete everything the app keeps for you on this computer',
        separatorBefore: true,
        onSelect: () => setRemoveDataDialogOpen(true)
      },
      { label: 'About', separatorBefore: true, onSelect: () => setAboutDialogOpen(true) }
    ]
  }

  // AI menu (ADR 0103): between View and Help; hidden by the
  // `aiFeaturesEnabled` preference, and omitted rather than rendered empty
  // when it has no items.
  const aiMenuItems: MenuBarItem[] = [
    {
      label: 'Copy AI instructions',
      title: 'For a chat with any AI assistant: the short guide to the .chd format',
      onSelect: () => {
        window.api.copyToClipboard(AI_INSTRUCTIONS)
        // The dialog's Copy button re-copies the instructions, not this
        // confirmation text.
        showAlert(
          'Copied the AI instructions to your clipboard. Paste them into a chat with Claude (or another AI assistant), then attach or paste your .chd file.',
          AI_INSTRUCTIONS
        )
      }
    },
    {
      label: 'Set up a folder for AI agents…',
      title:
        'Writes AGENTS.md, which most AI agents read, and CLAUDE.md with a skill, which Claude Code reads',
      onSelect: () => {
        window.api
          .enableAiInFolder()
          .then((result) => {
            if (result) showAlert(summarizeAiFolderResult(result))
          })
          .catch((err) =>
            showAlert(
              `Could not set up AI assistance: ${err instanceof Error ? err.message : String(err)}`
            )
          )
      }
    },
    {
      label: 'Install the MCP server for',
      title: 'An MCP server lets an AI app read, check and create diagrams in one folder',
      submenu: [
        // Claude Desktop exists for Windows and macOS only (ADR 0110).
        ...(window.api.platform === 'win32' || window.api.platform === 'darwin'
          ? [
              {
                label: 'Claude Desktop…',
                onSelect: () => {
                  window.api
                    .installClaudeExtension()
                    .catch((err) =>
                      showAlert(
                        `Could not install the Claude Desktop extension: ${err instanceof Error ? err.message : String(err)}`
                      )
                    )
                }
              }
            ]
          : []),
        {
          label: 'Other apps: copy server settings…',
          title: 'Settings that point an app that can use MCP servers at one folder',
          onSelect: () => {
            window.api
              .mcpServerAvailability()
              .then((availability) => {
                if (availability === 'available') setMcpDialogOpen(true)
                else if (availability === 'unsupported') {
                  showAlert(
                    'This copy of the app is an AppImage, which cannot give an MCP server a path that stays valid. Use the .deb or snap package, or run the server from a build of the repository (chd mcp <folder>).'
                  )
                } else {
                  showAlert(
                    'The MCP server is not part of this build. It is created by "npm run build:extension" (the normal build runs it).'
                  )
                }
              })
              .catch((err) =>
                showAlert(
                  `Could not make the MCP server settings: ${err instanceof Error ? err.message : String(err)}`
                )
              )
          }
        }
      ]
    }
  ]
  const aiMenu: MenuBarMenu | null =
    preferences.aiFeaturesEnabled && aiMenuItems.length > 0
      ? {
          label: 'AI',
          // Always visible when the menu is open (ADR 0103): anything an assistant
          // reads is sent to its provider.
          notice: 'Could cause data leaks: what an AI assistant reads is sent to its provider.',
          items: aiMenuItems
        }
      : null

  const menus: MenuBarMenu[] = [
    fileMenu,
    ...(isDiagramPersona ? [editMenu] : []),
    viewMenu,
    ...(aiMenu ? [aiMenu] : []),
    helpMenu
  ]

  // Command palette: every menu leaf above, flattened, plus the
  // few keyboard-only actions that have a real handler but no menu item of
  // their own (see the ADR for why exactly these six).
  const extraPaletteActions: ExtraPaletteAction[] = isDiagramPersona
    ? [
        {
          id: 'edit.duplicate',
          title: 'Duplicate selection',
          category: 'Edit',
          shortcut: acceleratorFor('edit.duplicate'),
          run: duplicateSelected
        },
        {
          id: 'selection.selectAll',
          title: 'Select everything',
          category: 'Selection',
          shortcut: acceleratorFor('selection.selectAll'),
          run: selectAll
        },
        {
          id: 'style.copy',
          title: 'Copy style',
          category: 'Style',
          shortcut: acceleratorFor('style.copy'),
          run: toggleStyleBrush
        },
        {
          id: 'style.paste',
          title: 'Apply copied style to selection',
          category: 'Style',
          shortcut: acceleratorFor('style.paste'),
          run: pasteStyleToSelection
        },
        {
          id: 'view.fit',
          title: 'Fit the whole diagram in view',
          category: 'View',
          shortcut: acceleratorFor('view.fit'),
          run: fitView
        },
        {
          id: 'search.toggle',
          title: 'Open or close search',
          category: 'Search',
          shortcut: acceleratorFor('search.toggle'),
          run: toggleSearchOverlay
        }
      ]
    : []
  const paletteActions = buildPaletteActions(menus, extraPaletteActions)
  return { menus, paletteActions }
}
