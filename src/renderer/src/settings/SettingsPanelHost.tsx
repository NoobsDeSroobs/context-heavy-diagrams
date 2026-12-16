import {
  useDiagramSettingsEntries,
  type DiagramSettingsInput
} from '../diagram-settings/useDiagramSettingsEntries'
import {
  usePreferenceEntries,
  type PreferenceEntriesInput
} from '../preferences/usePreferenceEntries'
import SettingsPanel from './SettingsPanel'
import type { SettingsTab } from './settingsEntries'

// Builds the entries of both tabs and hands them to the panel. Both are built whichever tab is shown,
// so the search can count the other tab's matches.
export default function SettingsPanelHost({
  tab,
  onTab,
  onClose,
  diagram,
  preferences
}: {
  tab: SettingsTab
  onTab: (tab: SettingsTab) => void
  onClose: () => void
  diagram: DiagramSettingsInput
  preferences: PreferenceEntriesInput
}): React.JSX.Element {
  const diagramEntries = useDiagramSettingsEntries(diagram)
  const preferenceEntries = usePreferenceEntries(preferences)
  return (
    <SettingsPanel
      tab={tab}
      onTab={onTab}
      onClose={onClose}
      diagramEntries={diagramEntries}
      preferenceEntries={preferenceEntries}
    />
  )
}
