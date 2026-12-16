import { useState } from 'react'
import SettingsEntryList from './SettingsEntryList'
import { DiagramTierIcon, PreferencesTierIcon } from './TierIcons'
import { filterEntries, type SettingsEntry, type SettingsTab } from './settingsEntries'

const TABS: {
  id: SettingsTab
  label: string
  caption: string
  title: string
  icon: React.JSX.Element
}[] = [
  {
    id: 'diagram',
    label: 'Diagram settings',
    caption: 'Changes the diagram',
    title:
      'Changes the diagram: how it renders, connects and what it says. Saved in its file, so whoever opens it sees these.',
    icon: <DiagramTierIcon />
  },
  {
    id: 'preferences',
    label: 'Preferences',
    caption: 'Changes how you interact',
    title:
      'Changes how you interact with the diagram, not what it says. Saved on this computer, for every diagram you open.',
    icon: <PreferencesTierIcon />
  }
]

interface SettingsPanelProps {
  tab: SettingsTab
  onTab: (tab: SettingsTab) => void
  onClose: () => void
  diagramEntries: readonly SettingsEntry[]
  preferenceEntries: readonly SettingsEntry[]
}

// The dock panel for both tiers of settings (ADR 0052), one tab each. The search filters the tab you
// are on; the other tab shows how many it would find, so a setting is never hunted for in the wrong
// tier. The tabs differ in lightness as well as hue (the --tier tokens).
export default function SettingsPanel({
  tab,
  onTab,
  onClose,
  diagramEntries,
  preferenceEntries
}: SettingsPanelProps): React.JSX.Element {
  const [query, setQuery] = useState('')
  const searching = query.trim() !== ''
  const entries = { diagram: diagramEntries, preferences: preferenceEntries }
  const counts = {
    diagram: filterEntries(diagramEntries, query).length,
    preferences: filterEntries(preferenceEntries, query).length
  }
  const shown = searching ? filterEntries(entries[tab], query) : entries[tab]
  const other = TABS.find((t) => t.id !== tab) ?? TABS[0]
  const current = TABS.find((t) => t.id === tab) ?? TABS[0]

  return (
    <div className="settings-panel" data-tab={tab}>
      <div className="settings-panel-toolbar">
        <span className="settings-panel-title">Settings</span>
        <input
          type="search"
          className="settings-panel-search"
          placeholder="Search"
          aria-label="Search settings"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="button" title="Close" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="settings-tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === tab}
            data-tier={t.id}
            title={t.title}
            className="settings-tab"
            onClick={() => onTab(t.id)}
          >
            <span className="settings-tab-name">
              {t.icon}
              {t.label}
              {searching && (
                <span className="settings-tab-count" aria-label={`${counts[t.id]} matches`}>
                  {counts[t.id]}
                </span>
              )}
            </span>
            <span className="settings-tab-caption">{t.caption}</span>
          </button>
        ))}
      </div>
      <div className="settings-panel-body" role="tabpanel">
        {searching && shown.length === 0 && (
          <p className="settings-empty">
            Nothing in {current.label} for “{query.trim()}”.{' '}
            {counts[other.id] > 0 && (
              <button type="button" className="settings-empty-link" onClick={() => onTab(other.id)}>
                {counts[other.id]} in {other.label} →
              </button>
            )}
          </p>
        )}
        <SettingsEntryList entries={shown} />
      </div>
    </div>
  )
}
