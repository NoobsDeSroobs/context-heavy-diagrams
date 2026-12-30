import type { EdgeStyle } from '@shared/diagram'
import type { AppPreferences } from './preferences'
import {
  clampUndoSteps,
  MIN_RECENT_DIAGRAMS_LIMIT,
  UNDO_STEPS,
  type EdgeAnimationMode
} from '@shared/preferences/preferences'
import { FieldRow, NumberField, SelectField } from '../ui/fields'
import { HoverCardSizeField, IsolateOpacityField, ZoomLimitField } from './PreferenceFields'
import { useRafThrottledCallback } from '../ui/useRafThrottledCallback'
import { useFontOptions } from '../styling/useFontOptions'
import MetamodelsFolderSection from '../conformance/MetamodelsFolderSection'
import { BETA_FEATURES, type BetaFeature } from '@shared/features/features'
import BetaFeaturesSection from './BetaFeaturesSection'
import ResetPreferencesSection from './ResetPreferencesSection'
import { BETA_FEATURES_ANCHOR } from './betaFeaturesAnchor'
import type { SettingsEntry } from '../settings/settingsEntries'

// '' means the field is absent (bezier, today's only historical behavior)
// — see PropertyPanel.tsx's identical ROUTING_STYLE_OPTIONS/own comment on
// why this is a local copy rather than a shared one (react-refresh/only-
// export-components).
const ROUTING_STYLE_OPTIONS: {
  value: Exclude<EdgeStyle['routingStyle'], undefined> | ''
  label: string
}[] = [
  { value: '', label: 'Bezier (default)' },
  { value: 'straight', label: 'Straight' },
  { value: 'step', label: 'Step' },
  { value: 'smoothstep', label: 'Smoothstep' },
  { value: 'catmullRom', label: 'Catmull-Rom (gravity)' }
]

// Whether edges set to Flow or Pulse move. 'system' follows the operating system's
// reduced-motion setting (Windows "Animation effects", which is also off in a Remote Desktop
// session); the other two are the person's own choice and win over it.
const ANIMATE_EDGES_OPTIONS: { value: EdgeAnimationMode; label: string }[] = [
  { value: 'system', label: 'Follow the system (default)' },
  { value: 'on', label: 'Always on' },
  { value: 'off', label: 'Always off' }
]

const PORTAL_MARK_OPTIONS: { value: string; label: string }[] = [
  { value: 'tilde', label: 'Tilde: a curved line across the edge (default)' },
  { value: 'oval', label: 'Oval: the line goes into one and out of the other' }
]

export interface PreferenceEntriesInput {
  preferences: AppPreferences
  onChange: (patch: Partial<AppPreferences>) => void
  onReset: () => void
  // The beta features to list; a test passes its own.
  betaFeatures?: readonly BetaFeature[]
}

// What a row means is its label's hover text, not a paragraph under it; the search reads the same
// words.
const ZOOM_LIMIT_HINT = 'The least and the most the canvas can zoom'
const UNDO_STEPS_HINT = `How many steps Undo can go back in each window, ${UNDO_STEPS.min} to ${UNDO_STEPS.max}. A lower number applies from your next change`
const HOVER_CARD_HINT =
  'Size of the card shown while Ctrl (Cmd on a Mac) is held over an element; it is shorter when its content is'
const ISOLATE_OPACITY_HINT =
  'How dim non-matching elements go while Isolate is active (0 = invisible, 1 = no dimming)'
const DRAG_SELECT_HINT =
  'On: an element must be entirely inside the drag box to be selected. Off: touching the box is enough.'
const SELECTED_EDGE_HINT =
  "Color a selected edge's line swaps to, so it stays easy to track in a busy diagram"
const LEAD_IN_HINT =
  'Pixels an edge travels straight out from its endpoint before curving; 0 means no straight stretch'
const ROUTING_HINT = 'The routing a new edge starts with'
const MAX_POINTS_HINT =
  'The most connection points a side may have. A diagram can set its own limit. Lowering it never removes points an element already has'
const ANIMATE_HINT =
  "Whether edges set to Flow or Pulse move. Follow the system uses the operating system's reduced-motion setting"
const PORTAL_HINT = 'How the two ends of a portal edge are marked'
const FONT_HINT =
  'Used for every label in a diagram that sets no font of its own. A diagram can set its own'
const RECENT_HINT = 'How many diagrams File → Recent Diagrams lists'
const SCAN_HINT =
  'Look for crash-recovery snapshots from diagrams that were never saved, every time the app starts'
const AI_HINT =
  'Show the AI menu, with helpers for working on your diagrams with Claude or another AI assistant'

function entry(
  section: string,
  key: string,
  label: string,
  hint: string | undefined,
  node: React.ReactNode,
  extra: Partial<SettingsEntry> = {}
): SettingsEntry {
  return { key, section, text: `${label} ${hint ?? ''}`, node, ...extra }
}

// The Preferences tab (ADR 0052: per installation, every diagram): global, app-wide values, not
// diagram content. None of it is undone, and a different diagram loading
// doesn't reset it.
//
// Reuses NumberField from the property panel's field primitives although nothing here is a style
// field on a selection: it is the same "draft until blur" number input. `mixed` and the session
// callbacks are property-panel concepts (multi-selection, undo grouping) that don't apply to a
// single global value, so they are passed as always-false/no-op.
export function usePreferenceEntries({
  preferences,
  onChange,
  onReset,
  betaFeatures = BETA_FEATURES
}: PreferenceEntriesInput): SettingsEntry[] {
  // Same rAF-coalescing as ColorField (ui/fields.tsx). This
  // input doesn't go through that shared component (see the comment below),
  // so it needs its own throttle rather than inheriting one.
  const throttledOnChange = useRafThrottledCallback(onChange)
  // For a diagram that sets no font of its own.
  const defaultFontOptions = useFontOptions([preferences.defaultFontFamily], 'Built-in font')

  const entries: SettingsEntry[] = [
    entry(
      'Canvas',
      'zoom-limit',
      'Zoom limit',
      ZOOM_LIMIT_HINT,
      <ZoomLimitField
        minZoom={preferences.minZoom}
        maxZoom={preferences.maxZoom}
        hint={ZOOM_LIMIT_HINT}
        onChange={onChange}
      />
    ),
    entry(
      'Canvas',
      'undo-steps',
      'Undo steps',
      UNDO_STEPS_HINT,
      <NumberField
        label="Undo steps"
        hint={UNDO_STEPS_HINT}
        value={preferences.undoSteps}
        mixed={false}
        min={UNDO_STEPS.min}
        max={UNDO_STEPS.max}
        onChange={(v) => onChange({ undoSteps: clampUndoSteps(v) })}
        onSessionStart={() => {}}
        onSessionEnd={() => {}}
      />
    ),
    entry(
      'Canvas',
      'isolate-opacity',
      'Isolate opacity',
      ISOLATE_OPACITY_HINT,
      <IsolateOpacityField
        value={preferences.isolateOpacity}
        hint={ISOLATE_OPACITY_HINT}
        onChange={onChange}
      />
    ),
    entry(
      'Canvas',
      'hover-card',
      'Hover card',
      HOVER_CARD_HINT,
      <HoverCardSizeField
        width={preferences.peekCardWidth}
        maxHeight={preferences.peekCardMaxHeight}
        hint={HOVER_CARD_HINT}
        onChange={onChange}
      />
    ),
    entry(
      'Selecting',
      'drag-select',
      'Drag-select requires full enclosure',
      DRAG_SELECT_HINT,
      <FieldRow label="Drag-select requires full enclosure" hint={DRAG_SELECT_HINT}>
        <input
          type="checkbox"
          checked={preferences.dragSelectRequiresFullEnclosure}
          onChange={(e) => onChange({ dragSelectRequiresFullEnclosure: e.target.checked })}
        />
      </FieldRow>
    ),
    entry(
      'Selecting',
      'selected-edge-color',
      'Selected edge color',
      SELECTED_EDGE_HINT,
      <FieldRow label="Selected edge color" hint={SELECTED_EDGE_HINT}>
        {/* Plain swatch, not the property panel's ColorField — that one
            supports an "unset" state (its × clear button) which doesn't
            apply here; this setting always has a concrete color, same
            always-required-value treatment as HighlightsPanel's own
            row swatches. */}
        <input
          type="color"
          className="property-color-swatch"
          value={preferences.selectedEdgeHighlightColor}
          onChange={(e) => throttledOnChange({ selectedEdgeHighlightColor: e.target.value })}
        />
      </FieldRow>
    ),
    entry(
      'Edges',
      'lead-in',
      'Edge straight lead-in (px)',
      LEAD_IN_HINT,
      <NumberField
        label="Edge straight lead-in (px)"
        hint={LEAD_IN_HINT}
        value={preferences.edgeStraightSegmentLength}
        mixed={false}
        min={0}
        onChange={(v) => onChange({ edgeStraightSegmentLength: v ?? 0 })}
        onSessionStart={() => {}}
        onSessionEnd={() => {}}
      />
    ),
    entry(
      'Edges',
      'routing',
      'Default edge routing',
      ROUTING_HINT,
      <SelectField
        label="Default edge routing"
        hint={ROUTING_HINT}
        value={preferences.defaultEdgeStyle.routingStyle ?? ''}
        mixed={false}
        options={ROUTING_STYLE_OPTIONS}
        onChange={(v) =>
          onChange({
            defaultEdgeStyle: {
              ...preferences.defaultEdgeStyle,
              routingStyle: v === '' ? undefined : v
            }
          })
        }
      />
    ),
    entry(
      'Edges',
      'max-points',
      'Max connection points per side',
      MAX_POINTS_HINT,
      <NumberField
        label="Max connection points per side"
        hint={MAX_POINTS_HINT}
        value={preferences.maxConnectionPointsPerSide}
        mixed={false}
        min={1}
        onChange={(v) => onChange({ maxConnectionPointsPerSide: v ?? 1 })}
        onSessionStart={() => {}}
        onSessionEnd={() => {}}
      />,
      { overridable: true }
    ),
    entry(
      'Edges',
      'animate',
      'Animate edges',
      ANIMATE_HINT,
      <SelectField
        label="Animate edges"
        hint={ANIMATE_HINT}
        value={preferences.animateEdges}
        mixed={false}
        options={ANIMATE_EDGES_OPTIONS}
        onChange={(v) => onChange({ animateEdges: v })}
      />
    ),
    entry(
      'Edges',
      'portal-mark',
      'Portal mark',
      PORTAL_HINT,
      <SelectField
        label="Portal mark"
        hint={PORTAL_HINT}
        value={preferences.portalMark}
        mixed={false}
        options={PORTAL_MARK_OPTIONS}
        onChange={(v) => onChange({ portalMark: v === 'oval' ? 'oval' : 'tilde' })}
      />
    ),
    entry(
      'Text',
      'default-font',
      'Default font',
      FONT_HINT,
      <SelectField
        label="Default font"
        hint={FONT_HINT}
        value={preferences.defaultFontFamily ?? ''}
        mixed={false}
        options={defaultFontOptions}
        onChange={(v) => onChange({ defaultFontFamily: v === '' ? undefined : v })}
      />,
      { overridable: true }
    ),
    entry(
      'Files',
      'recent-limit',
      'Recent diagrams to remember',
      RECENT_HINT,
      <NumberField
        label="Recent diagrams to remember"
        hint={RECENT_HINT}
        value={preferences.recentDiagramsLimit}
        mixed={false}
        min={MIN_RECENT_DIAGRAMS_LIMIT}
        onChange={(v) =>
          onChange({ recentDiagramsLimit: Math.max(MIN_RECENT_DIAGRAMS_LIMIT, v ?? 10) })
        }
        onSessionStart={() => {}}
        onSessionEnd={() => {}}
      />
    ),
    entry(
      'Files',
      'scan-unsaved',
      'Scan for unsaved diagrams on startup',
      SCAN_HINT,
      <FieldRow label="Scan for unsaved diagrams on startup" hint={SCAN_HINT}>
        <input
          type="checkbox"
          checked={preferences.scanForUnsavedRecoveryOnStartup}
          onChange={(e) => onChange({ scanForUnsavedRecoveryOnStartup: e.target.checked })}
        />
      </FieldRow>
    ),
    entry(
      'Files',
      'metamodels-folder',
      'Metamodels folder',
      'Where your diagram metamodels live and where New metamodel starts. Choose folder, use default',
      <MetamodelsFolderSection
        chosen={preferences.metamodelsFolder}
        onReset={() => onChange({ metamodelsFolder: undefined })}
      />
    ),
    entry(
      'AI',
      'ai-menu',
      'Show AI menu',
      AI_HINT,
      <FieldRow label="Show AI menu" hint={AI_HINT}>
        <input
          type="checkbox"
          checked={preferences.aiFeaturesEnabled}
          onChange={(e) => onChange({ aiFeaturesEnabled: e.target.checked })}
        />
      </FieldRow>
    )
  ]

  // A release without a beta shows nothing.
  if (betaFeatures.length > 0) {
    entries.push(
      entry(
        'Beta features',
        'beta-features',
        'Beta features',
        betaFeatures.map((f) => `${f.label} ${f.description}`).join(' '),
        <BetaFeaturesSection
          registry={betaFeatures}
          flags={preferences.features}
          onChange={(features) => onChange({ features })}
        />,
        { anchor: BETA_FEATURES_ANCHOR }
      )
    )
  }
  entries.push(
    entry(
      'Reset',
      'reset-preferences',
      'Reset preferences',
      'Put the settings back to their defaults',
      <ResetPreferencesSection onReset={onReset} />
    )
  )
  return entries
}
