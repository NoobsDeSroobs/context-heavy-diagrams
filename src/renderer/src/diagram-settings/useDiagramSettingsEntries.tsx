import type {
  EdgeDirectionSet,
  EdgeDirectionSetStyle,
  EdgeLabelBackground,
  FollowingLabelBackground,
  GravityPreset,
  HorizontalLabelBackground,
  JsonValue,
  RequiredTagDefinition
} from '@shared/diagram'
import { primaryFamily } from '@shared/styling/fontStack'
import {
  DEFAULT_FOLLOWING_BACKGROUND,
  DEFAULT_HORIZONTAL_BACKGROUND,
  cleanLabelBackground,
  resolveLabelBackground
} from '@shared/edges/labelBackground'
import { SelectField } from '../ui/fields'
import { useFontOptions } from '../styling/useFontOptions'
import RequiredTagsSection from '../tagging/RequiredTagsSection'
import type { TagCascade } from '../tagging/useTagCascade'
import GravityPresetsSection from '../nodes/GravityPresetsSection'
import EdgeDirectionSetsSection from '../edges/EdgeDirectionSetsSection'
import type { SettingsEntry } from '../settings/settingsEntries'
import { MaxConnectionPointsRow } from './MaxConnectionPointsRow'

const HORIZONTAL_OPTIONS: { value: HorizontalLabelBackground; label: string }[] = [
  { value: 'box', label: 'Box (default)' },
  { value: 'shrinkwrap', label: 'Shrinkwrap' }
]
const FOLLOWING_OPTIONS: { value: FollowingLabelBackground; label: string }[] = [
  { value: 'shrinkwrap', label: 'Shrinkwrap (default)' },
  { value: 'none', label: 'None' }
]

// What a row means is its label's hover text, not a paragraph under it; the search reads the same
// words.
const MAX_POINTS_HINT =
  'Overrides your Preferences default for this diagram. Lowering it never removes points an element already has, only stops adding more'
const FONT_HINT =
  'Used for every label in this diagram unless an element sets its own. A font installed on your computer may look different on another one; the fallback after the name keeps it close'
const HORIZONTAL_HINT =
  'What sits behind a horizontal edge label: a box round all its lines, or a shrinkwrap round the letters of each line'
const FOLLOWING_HINT =
  'What sits behind a label that follows its edge: a shrinkwrap round the letters, or nothing. A box cannot bend'

export interface DiagramSettingsInput {
  // --- Max connection points per side ---
  // Raw diagram value — undefined means "not overridden, using the
  // Preferences default." Same raw-vs-resolved distinction as the sections
  // below.
  maxConnectionPointsPerSide: number | undefined
  preferencesDefault: number
  onChangeMaxConnectionPoints: (value: number | undefined) => void
  // --- Font ---
  // Raw diagram value, like the field above; the Preferences default is what undefined falls back to.
  fontFamily: string | undefined
  preferencesFontFamily: string | undefined
  onChangeFontFamily: (value: string | undefined) => void
  // --- Edge label background ---
  // Raw diagram value; absent means the defaults.
  edgeLabelBackground: EdgeLabelBackground | undefined
  onChangeEdgeLabelBackground: (value: EdgeLabelBackground | undefined) => void
  // --- Required tags section ---
  requiredTags: RequiredTagDefinition[]
  usedTags: { key: string; value: JsonValue }[]
  onChangeRequiredTags: (tags: RequiredTagDefinition[]) => void
  tagCascade: TagCascade
  // --- Line bend presets section ---
  gravityPresets: GravityPreset[]
  onChangeGravityPresets: (presets: GravityPreset[]) => void
  gravityPresetsUserDefault: GravityPreset[] | undefined
  onSetGravityPresetsUserDefault: (presets: GravityPreset[]) => void
  onClearGravityPresetsUserDefault: () => void
  // --- Edge direction sets section ---
  edgeDirectionSets: EdgeDirectionSet[]
  activeEdgeDirectionSetId: string | undefined
  onSwitchEdgeDirectionSet: (id: string) => void
  defaultEdgeDirectionSetId: string | undefined
  onSetDefaultEdgeDirectionSet: (id: string) => void
  onCreateEdgeDirectionSet: () => void
  onDuplicateEdgeDirectionSet: (id: string) => void
  onRenameEdgeDirectionSet: (id: string, name: string) => void
  onUpdateEdgeDirectionSetStyle: (id: string, patch: Partial<EdgeDirectionSetStyle>) => void
  onDeleteEdgeDirectionSet: (id: string) => void
}

// The Diagram settings tab (ADR 0052: per diagram, stored in the .chd file): what the diagram needs
// so that it says what it should. Highlights and Legend are floating popups by design, Diagnostics
// and Layers have no state of their own, and the Style Palette is per installation.
export function useDiagramSettingsEntries({
  maxConnectionPointsPerSide,
  preferencesDefault,
  onChangeMaxConnectionPoints,
  fontFamily,
  preferencesFontFamily,
  onChangeFontFamily,
  edgeLabelBackground,
  onChangeEdgeLabelBackground,
  requiredTags,
  usedTags,
  onChangeRequiredTags,
  tagCascade,
  gravityPresets,
  onChangeGravityPresets,
  gravityPresetsUserDefault,
  onSetGravityPresetsUserDefault,
  onClearGravityPresetsUserDefault,
  edgeDirectionSets,
  activeEdgeDirectionSetId,
  onSwitchEdgeDirectionSet,
  defaultEdgeDirectionSetId,
  onSetDefaultEdgeDirectionSet,
  onCreateEdgeDirectionSet,
  onDuplicateEdgeDirectionSet,
  onRenameEdgeDirectionSet,
  onUpdateEdgeDirectionSetStyle,
  onDeleteEdgeDirectionSet
}: DiagramSettingsInput): SettingsEntry[] {
  const labelBackground = resolveLabelBackground(edgeLabelBackground)
  const fontOptions = useFontOptions(
    [fontFamily],
    preferencesFontFamily ? `My default (${primaryFamily(preferencesFontFamily)})` : 'Built-in font'
  )

  return [
    {
      key: 'max-points',
      section: 'Connections',
      text: `Max connection points per side ${MAX_POINTS_HINT}`,
      node: (
        <MaxConnectionPointsRow
          value={maxConnectionPointsPerSide}
          preferencesDefault={preferencesDefault}
          hint={MAX_POINTS_HINT}
          onChange={onChangeMaxConnectionPoints}
        />
      )
    },
    {
      key: 'font',
      section: 'Text',
      text: `Font ${FONT_HINT}`,
      node: (
        <SelectField
          label="Font"
          hint={FONT_HINT}
          value={fontFamily ?? ''}
          mixed={false}
          options={fontOptions}
          onChange={(v) => onChangeFontFamily(v === '' ? undefined : v)}
        />
      )
    },
    {
      key: 'horizontal-background',
      section: 'Edge labels',
      text: `Horizontal label background ${HORIZONTAL_HINT}`,
      node: (
        <SelectField<HorizontalLabelBackground>
          label="Horizontal label background"
          hint={HORIZONTAL_HINT}
          value={labelBackground.horizontal}
          mixed={false}
          options={HORIZONTAL_OPTIONS}
          onChange={(v) =>
            onChangeEdgeLabelBackground(
              cleanLabelBackground({
                ...edgeLabelBackground,
                horizontal: v === DEFAULT_HORIZONTAL_BACKGROUND ? undefined : v
              })
            )
          }
        />
      )
    },
    {
      key: 'following-background',
      section: 'Edge labels',
      text: `Following label background ${FOLLOWING_HINT}`,
      node: (
        <SelectField<FollowingLabelBackground>
          label="Following label background"
          hint={FOLLOWING_HINT}
          value={labelBackground.following}
          mixed={false}
          options={FOLLOWING_OPTIONS}
          onChange={(v) =>
            onChangeEdgeLabelBackground(
              cleanLabelBackground({
                ...edgeLabelBackground,
                following: v === DEFAULT_FOLLOWING_BACKGROUND ? undefined : v
              })
            )
          }
        />
      )
    },
    {
      key: 'diagram-settings-required-tags',
      section: 'Required tags',
      text: 'tags values allowed push down pull up',
      block: {},
      node: (
        <RequiredTagsSection
          requiredTags={requiredTags}
          usedTags={usedTags}
          onChange={onChangeRequiredTags}
          cascade={tagCascade}
        />
      )
    },
    {
      key: 'diagram-settings-bend-presets',
      section: 'Line bend presets',
      text: 'gravity curve bend default',
      block: { defaultOpen: false },
      node: (
        <GravityPresetsSection
          presets={gravityPresets}
          onChange={onChangeGravityPresets}
          userDefault={gravityPresetsUserDefault}
          onSetUserDefault={onSetGravityPresetsUserDefault}
          onClearUserDefault={onClearGravityPresetsUserDefault}
        />
      )
    },
    {
      key: 'diagram-settings-edge-direction-sets',
      section: 'Edge direction sets',
      text: 'arrowhead direction style set',
      block: { defaultOpen: false },
      node: (
        <EdgeDirectionSetsSection
          sets={edgeDirectionSets}
          activeId={activeEdgeDirectionSetId}
          onSwitchActive={onSwitchEdgeDirectionSet}
          defaultId={defaultEdgeDirectionSetId}
          onSetDefault={onSetDefaultEdgeDirectionSet}
          onCreate={onCreateEdgeDirectionSet}
          onDuplicate={onDuplicateEdgeDirectionSet}
          onRename={onRenameEdgeDirectionSet}
          onUpdateStyle={onUpdateEdgeDirectionSetStyle}
          onDelete={onDeleteEdgeDirectionSet}
        />
      )
    }
  ]
}
