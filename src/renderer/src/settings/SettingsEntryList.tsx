import { CollapsibleSection } from '../ui/fields'
import { groupBySection, type SettingsEntry } from './settingsEntries'

// The entries of one tab under their headers. The caller filters them first.
export default function SettingsEntryList({
  entries
}: {
  entries: readonly SettingsEntry[]
}): React.JSX.Element {
  return (
    <>
      {groupBySection(entries).map((group) => (
        <div key={group.section} id={group.anchor} className="settings-group">
          {group.rows.length > 0 && (
            <>
              <h3 className="settings-group-title">{group.section}</h3>
              {group.rows.map((row) => (
                <div
                  key={row.key}
                  className={row.overridable ? 'settings-row settings-overridable' : 'settings-row'}
                >
                  {row.node}
                </div>
              ))}
            </>
          )}
          {group.blocks.map((block) => (
            <CollapsibleSection
              key={block.key}
              title={block.section}
              sectionKey={block.key}
              defaultOpen={block.block?.defaultOpen ?? true}
            >
              {block.node}
            </CollapsibleSection>
          ))}
        </div>
      ))}
    </>
  )
}
