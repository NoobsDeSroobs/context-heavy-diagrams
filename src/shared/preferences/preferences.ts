import type { EdgeStyle, GravityPreset, NodeStyle } from '../diagram'
import { PEEK_CARD_MAX_HEIGHT, PEEK_CARD_WIDTH, clampPeekSize } from './peekCard.ts'
import { UTILITY_DOCK_WIDTH, clampDockWidth } from './panelWidth.ts'
import type { PortalMarkKind } from '../portals/portals.ts'
import { normalizeFeatures } from '../features/features.ts'
import { normalizeWindowState, type WindowState } from './windowState.ts'

// The app-wide Preferences tier — per-installation, every-diagram (see the
// glossary and ADR 0052's addendum for the "Settings" -> "Preferences"
// rename). Moved here from the renderer — main needs this
// exact shape too, to read/write the real per-OS file directly
// (app.getPath('userData')/settings.json — filename kept for existing
// installs) rather than the renderer's own localStorage, which only a
// renderer can reach.

export interface PaletteColor {
  label: string
  value: string
}

// One named set of reusable colors + fonts. Several
// are kept around at once ("Company", "GDPR", "Client"); exactly one is
// active at a time and feeds the color fields / Font Family dropdown. The
// `id` is the stable handle the active pointer uses, so renaming a palette
// never loses its active status.
export interface NamedStylePalette {
  id: string
  name: string
  colors: PaletteColor[]
  fonts: string[]
}

// The older single-palette shape, kept only so normalizePreferences can
// migrate an older settings.json forward. Never written by current code.
export interface LegacyStylePalette {
  colors: PaletteColor[]
  fonts: string[]
}

// Fixed id for the palette an older single-palette settings.json is migrated into, and
// for the one DEFAULT_PREFERENCES seeds — deterministic so the migration is
// idempotent and so every fresh install starts from the same handle.
export const DEFAULT_STYLE_PALETTE_ID = 'palette-default'

export type LegendCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

// Global, app-wide preferences — not diagram content, not window-local UI
// state. Deliberately one extensible object under one storage key, not one
// key per field (theme.ts's own pattern, predating this): the next global
// preference just adds a field here and a row in the Preferences tab, no new
// storage/sync plumbing. It exists as its own thing
// rather than being folded into wherever the first one happened to be
// needed.
export interface AppPreferences {
  // Pixels each edge travels straight out from its endpoint before
  // curving toward the other end — 0 means "no forced straight segment,"
  // today's only behavior.
  edgeStraightSegmentLength: number
  // Upper bound on the property panel's per-side connection point count
  // field — the total shown to the user, including the always-present
  // default point for that side.
  maxConnectionPointsPerSide: number
  // Whether app startup scans for crash-recovery snapshots from diagrams
  // that were never saved (see ADR 0040) — a real cost (disk scan
  // before the first window can usefully act on it) some users may want
  // to skip. Main reads this directly from the real settings file at
  // startup, no separate mirror file needed anymore.
  scanForUnsavedRecoveryOnStartup: boolean
  // A selected edge's stroke swaps to this color entirely (overriding its
  // own explicit style and any highlight-match color), so it stays
  // findable at a glance in a busy diagram, even at a dense connection point (see
  // docs/known-issues.md).
  // Edges only, not nodes — nodes already get a normal selection outline
  // from React Flow itself.
  selectedEdgeHighlightColor: string
  // Raw style fields stamped onto every newly created edge's data.style
  // (Canvas.tsx's onConnect/onConnectEnd). Same
  // EdgeStyle shape StylePicker's presets already produce, so
  // the toolbar control reuses that exact picker rather than a new one.
  // Empty object means "today's existing look" (whatever LabeledEdge and
  // <ReactFlow>'s own defaultEdgeOptions fall back to) — an unset field
  // here doesn't get a hardcoded second default of its own.
  defaultEdgeStyle: EdgeStyle
  // User/org-owned reusable colours and fonts, kept as named palettes. They
  // appear as quick-picks in ColorField (Fill/Border/Font colour, panel and context-menu popups)
  // and the Font Family dropdown, from the palette activeStylePaletteId points at, resolved live
  // via effectiveStylePalette(). Several palettes are kept and switched in StylePalettePanel;
  // importing a file adds one. Colours and fonts only: canvas background and per-type default
  // styles below are single global values, since the feature is "get the colours right while
  // authoring", not swappable diagram themes.
  stylePalettes: NamedStylePalette[]
  // Which entry of stylePalettes is currently active. null (or a dangling
  // id) means "fall back to the first palette, or an empty set if there
  // are none" — see effectiveStylePalette().
  activeStylePaletteId: string | null
  // Default style stamped onto a new Entity/Container/Text. Set explicitly
  // (StylePalettePanel's "Set as default", copying a selected element's style), never inferred from
  // what was used last. Edges have this via defaultEdgeStyle above. Absent per type
  // means today's look (Container keeps its hardcoded faint-fill fallback; Entity/Text keep ADR
  // 0014's "no style at all").
  defaultStyles: { entity?: NodeStyle; container?: NodeStyle; text?: NodeStyle }
  // Overrides React Flow's own light/dark default canvas background —
  // Global, not per-diagram (matches the rest of the
  // style palette). Absent means today's existing theme-based background,
  // unchanged.
  canvasBackgroundColor?: string
  // PNG export: the last used values from the Export as PNG… dialog (ExportPngDialog),
  // kept only so the dialog reopens prefilled; the dialog is where they are edited. paddingPx:
  // pixels around the diagram's content bounds. transparentBackground: omit the canvas background
  // instead of filling it. backgroundColorOverride: an explicit fill distinct from
  // canvasBackgroundColor (the on-screen background); absent means use what is on screen now.
  pngExportPaddingPx: number
  pngExportTransparentBackground: boolean
  pngExportBackgroundColorOverride?: string
  // Which corner the auto-placed legend (diagram Legend entries + enabled
  // highlights) goes in — see legend/legendPlacement.ts. Same "remembers
  // the dialog's last choice" treatment as the three fields above.
  pngExportLegendCorner: LegendCorner
  // React Flow's own selectionMode prop (SelectionMode.Full/.Partial),
  // exposed as a Setting rather than hardcoded, since drag-to-select gets heavy use alongside
  // multi-connection lines. true (Full, today's only prior behavior):
  // an element must be entirely inside the drag box to be selected.
  // false (Partial): touching the box's edge is enough — usually the more
  // useful mode once you're deliberately drag-selecting a cluster rather
  // than a precise sub-area.
  dragSelectRequiresFullEnclosure: boolean
  // React Flow's own minZoom/maxZoom props, exposed as a Setting rather
  // than hardcoded — previously never set at all (silently inheriting
  // React Flow's own 0.5/2 library defaults) until a large diagram made
  // "zoom out further" a real ask. Global, not per-diagram, same as every
  // other canvas-behavior Setting here.
  minZoom: number
  maxZoom: number
  // Opacity applied to every element outside the current search match set
  // while Isolate is active — global, not per-diagram,
  // same tier as every other canvas-behavior Setting here. 0 would hide
  // non-matches entirely; deliberately left as a plain opacity rather than
  // a visibility toggle so de-emphasized structure/context stays visible.
  isolateOpacity: number
  // Size of the card shown while Ctrl (Cmd on a Mac) is held over an element, in pixels: its width
  // and the height beyond which its content is trimmed. Clamped at every normalize
  // boundary.
  peekCardWidth: number
  peekCardMaxHeight: number
  // Width in pixels of the right-hand dock that holds the notes, diagnostics, changes and other side
  // panels, set by dragging its edge. Clamped at every normalize boundary.
  utilityDockWidth: number
  // Whether the minimap is drawn in the corner of the canvas. A per-person display
  // choice; nothing about it is stored in a diagram.
  showMinimap: boolean
  // Whether the zoom in and zoom out buttons are in the corner panel of the canvas. Off by
  // default: the wheel, a trackpad and the keyboard zoom, so the buttons are for those without. A
  // per-person display choice; nothing about it is stored in a diagram.
  showZoomControls: boolean
  // Directory of the last opened or saved diagram, passed as `defaultPath` to File -> Open/Save As
  // so the dialogs start where the user was last working. Absent means no dialog opened yet this
  // install, deliberately not defaulted to e.g. the home directory. Written by main
  // (windows.ts/diagram.ts), never edited through the Preferences tab: a silent backend preference,
  // not UI.
  lastOpenedDirectory?: string
  // The size and state the last window was left in, so the next one opens that way (windowState.ts).
  // Written by main when the last diagram window closes, never edited through the Preferences tab.
  // Absent means nothing saved yet: a window opens maximized.
  windowState?: WindowState
  // Absolute paths of recently opened or saved diagrams, most recent first, feeding File -> Recent
  // Diagrams. Every path that lands in a window funnels through diagram:openPath, so
  // "opened" covers File -> Open, drag-and-drop and following a linked diagram; a repeat Save
  // counts too. Deduped, clamped to `recentDiagramsLimit` at every normalize boundary. Written by
  // main; the list isn't user-facing, only its limit and "Clear Recent" are. Absent means none yet.
  recentDiagrams?: string[]
  // Absolute paths of diagrams the person has starred in File -> Recent Diagrams (starredDiagrams.ts):
  // always listed there, outside the limit and not cleared by Clear Recent. Per machine, in the order
  // starred. Absent means none.
  starredDiagrams?: string[]
  // How many entries File -> Recent Diagrams keeps. User-facing (unlike the
  // list). Lowering it trims the stored list at the next normalize; the
  // dropped entries don't come back if raised again. Absent means the
  // default (10).
  recentDiagramsLimit: number
  // User default tier for line gravity/bend presets (the Diagram override -> User default
  // -> Built-in default pattern of ADR 0052). Absent means no personal default, falling through to
  // DEFAULT_GRAVITY_PRESETS (lineGravityPresets.ts), the same "absent means default" convention as
  // everywhere else. It applies live to any open diagram without its own override, resolved
  // reactively and not baked in at load; a diagram with its own override always wins.
  gravityPresetsUserDefault?: GravityPreset[]
  // User default tier for the font of a diagram that sets none (ADR 0052's pattern). A
  // raw CSS font-family value. Absent means the built-in font. Applies live to any open diagram
  // without its own font.
  defaultFontFamily?: string
  // Where the user's diagram metamodels live and where "New metamodel" starts (ADR 0131). Absent
  // means a `metamodels` folder in the app's user-data folder.
  metamodelsFolder?: string
  // Whether the top-level AI menu (and everything hanging off it) is shown —
  // see ADR 0103. A pure chrome toggle: nothing in a .chd file depends on it.
  // Default on; a future installer can seed it from its "enable AI features?"
  // question.
  aiFeaturesEnabled: boolean
  // Whether edges set to Flow or Pulse move. A viewing choice only: still draws them
  // still, and the diagram is not changed. Applies live to every open diagram. 'system' follows the
  // operating system's reduced-motion setting, which is what a fresh install does; 'on' and 'off'
  // are the person's own choice and win over it.
  animateEdges: EdgeAnimationMode
  // How a portal is marked where an edge goes into its gap and comes out: a curved S across the
  // edge, or an oval. Each person reads one more easily, so it is a preference; nothing about it is
  // stored in a diagram.
  portalMark: PortalMarkKind
  // How many steps Undo can go back in each window (UNDO_STEPS). Clamped at every normalize
  // boundary.
  undoSteps: number
  // Which beta features (BETA_FEATURES) the person has turned on, by id. Only registered ids are
  // kept (normalizePreferences), so a deleted beta never leaves a stray entry behind; one never
  // switched on is off. Nothing about it is stored in a diagram.
  features: Record<string, boolean>
}

export type EdgeAnimationMode = 'system' | 'on' | 'off'

// Whether animated edges move, from the preference and whether the system asks for reduced motion.
export function edgeAnimationIsOn(mode: EdgeAnimationMode, systemReducesMotion: boolean): boolean {
  if (mode === 'on') return true
  if (mode === 'off') return false
  return !systemReducesMotion
}

// A stored value, read as a mode. Until 0.5.1 this was a boolean that defaulted to true and was
// written back with every other preference, so a stored true says nothing about what the person
// chose and is read as 'system'; a stored false was always a choice. Anything else is 'system'.
export function readEdgeAnimationMode(value: unknown): EdgeAnimationMode {
  if (value === 'on' || value === 'off') return value
  if (value === false) return 'off'
  return 'system'
}

// The history is held in memory, and unchanged elements are shared between its steps.
export const UNDO_STEPS = { default: 100, min: 10, max: 1000 }

export function clampUndoSteps(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return UNDO_STEPS.default
  return Math.min(UNDO_STEPS.max, Math.max(UNDO_STEPS.min, Math.round(value)))
}

export const DEFAULT_PREFERENCES: AppPreferences = {
  edgeStraightSegmentLength: 8,
  maxConnectionPointsPerSide: 12,
  scanForUnsavedRecoveryOnStartup: true,
  // Vivid magenta — deliberately outside the typical blue/green/red/orange
  // range diagram content tends to use, so it reads unambiguously as "this
  // is a UI selection indicator," not part of the diagram itself.
  selectedEdgeHighlightColor: '#ff00aa',
  defaultEdgeStyle: {},
  stylePalettes: [{ id: DEFAULT_STYLE_PALETTE_ID, name: 'Default', colors: [], fonts: [] }],
  activeStylePaletteId: DEFAULT_STYLE_PALETTE_ID,
  defaultStyles: {},
  pngExportPaddingPx: 40,
  pngExportTransparentBackground: false,
  pngExportLegendCorner: 'bottom-left',
  dragSelectRequiresFullEnclosure: true,
  minZoom: 0.1,
  maxZoom: 2,
  isolateOpacity: 0.5,
  peekCardWidth: PEEK_CARD_WIDTH.default,
  peekCardMaxHeight: PEEK_CARD_MAX_HEIGHT.default,
  utilityDockWidth: UTILITY_DOCK_WIDTH.default,
  showMinimap: true,
  showZoomControls: false,
  recentDiagramsLimit: 10,
  aiFeaturesEnabled: true,
  animateEdges: 'system',
  portalMark: 'tilde',
  undoSteps: UNDO_STEPS.default,
  features: {}
}

// Standard desktop convention; also a floor for the user-facing limit input
// so "0 recents" can't be configured (use Clear Recent to empty it).
export const MIN_RECENT_DIAGRAMS_LIMIT = 1

// Prepend `path` to the recent list, move it to the top if already present
// (case-sensitive exact match — these are absolute paths from the OS, not
// user input), and clamp to `limit`. Pure; main calls this before writing.
export function withRecentDiagram(
  list: string[] | undefined,
  path: string,
  limit: number
): string[] {
  const rest = (list ?? []).filter((p) => p !== path)
  return [path, ...rest].slice(0, Math.max(1, limit))
}

// Every point that receives a stored or relayed preferences blob runs this (main's file read, the
// renderer's file read, the cross-window broadcast, the legacy-localStorage migration). The
// standing rule is that no AppPreferences field may resolve to undefined, so re-merging over
// DEFAULT_PREFERENCES at each boundary is deliberate, not redundant: a field added in newer
// renderer code must still show its default when main hasn't been rebuilt yet (this bit us once
// with isolateOpacity).
//
// It also carries the named-palettes migration: an older blob has a single
// `stylePalette: { colors, fonts }` and no `stylePalettes`, and is folded into the collection as
// one "Default" palette. Idempotent: a migrated blob has `stylePalettes`, so the branch is skipped.
export function normalizePreferences(
  raw: Omit<Partial<AppPreferences>, 'animateEdges'> & {
    // A boolean before 0.5.1 (see readEdgeAnimationMode).
    animateEdges?: unknown
    stylePalette?: LegacyStylePalette
    // What metamodelsFolder was called before the rename: read, then dropped.
    profilesFolder?: string
    // Pre-rename field name (Shape -> Entity) — `defaultStyles`
    // itself is spread from `rest` below, so this legacy sub-key is read and
    // folded in separately rather than via `rest`.
    defaultStyles?: {
      shape?: NodeStyle
      entity?: NodeStyle
      container?: NodeStyle
      text?: NodeStyle
    }
  }
): AppPreferences {
  const { stylePalette: legacy, profilesFolder: legacyFolder, ...rest } = raw
  const merged: AppPreferences = {
    ...DEFAULT_PREFERENCES,
    ...rest,
    animateEdges: readEdgeAnimationMode(raw.animateEdges)
  }
  merged.portalMark = merged.portalMark === 'oval' ? 'oval' : 'tilde'
  merged.features = normalizeFeatures(merged.features)
  merged.undoSteps = clampUndoSteps(merged.undoSteps)
  if (legacyFolder && !merged.metamodelsFolder) merged.metamodelsFolder = legacyFolder
  merged.peekCardWidth = clampPeekSize(merged.peekCardWidth, PEEK_CARD_WIDTH)
  merged.peekCardMaxHeight = clampPeekSize(merged.peekCardMaxHeight, PEEK_CARD_MAX_HEIGHT)
  merged.utilityDockWidth = clampDockWidth(merged.utilityDockWidth)
  merged.showMinimap = merged.showMinimap !== false
  merged.showZoomControls = merged.showZoomControls === true
  const windowState = normalizeWindowState(merged.windowState)
  if (windowState) merged.windowState = windowState
  else delete merged.windowState
  if (raw.defaultStyles?.shape && !raw.defaultStyles.entity) {
    merged.defaultStyles = { ...merged.defaultStyles, entity: raw.defaultStyles.shape }
  }
  // Recent-diagrams list: dedupe defensively and clamp to the (possibly
  // just-lowered) limit, so every boundary that receives a prefs blob
  // enforces both — same "normalize, don't trust the stored shape" stance
  // as the stylePalette migration below.
  if (merged.recentDiagrams && merged.recentDiagrams.length > 0) {
    const deduped = [...new Set(merged.recentDiagrams)]
    merged.recentDiagrams = deduped.slice(
      0,
      Math.max(MIN_RECENT_DIAGRAMS_LIMIT, merged.recentDiagramsLimit)
    )
  }
  if (merged.starredDiagrams) {
    merged.starredDiagrams = [
      ...new Set(merged.starredDiagrams.filter((p) => typeof p === 'string' && p !== ''))
    ]
  }
  if (legacy && !rest.stylePalettes) {
    merged.stylePalettes = [
      {
        id: DEFAULT_STYLE_PALETTE_ID,
        name: 'Default',
        colors: legacy.colors ?? [],
        fonts: legacy.fonts ?? []
      }
    ]
    merged.activeStylePaletteId = DEFAULT_STYLE_PALETTE_ID
  }
  return merged
}

// The colours and fonts every colour field and the Font Family dropdown draw from: the palette
// `activeId` points at, falling back to the first palette if that id is dangling, then to an empty
// set. Takes the two fields, not the whole AppPreferences (as effectiveGravityPresets does, ADR
// 0066), so a useMemo over it lists exactly what it depends on. Resolved live on every render, so
// switching the active palette applies everywhere immediately.
export function effectiveStylePalette(
  palettes: NamedStylePalette[],
  activeId: string | null
): LegacyStylePalette {
  return palettes.find((p) => p.id === activeId) ?? palettes[0] ?? { colors: [], fonts: [] }
}
