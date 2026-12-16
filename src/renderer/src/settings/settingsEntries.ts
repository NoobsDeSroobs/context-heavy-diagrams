import type { ReactNode } from 'react'

// The two tiers of settings share one panel with a tab each (ADR 0052): a Diagram setting is saved
// in the diagram's file, a Preference on this computer.
export type SettingsTab = 'diagram' | 'preferences'

// One thing in a tab: a row, or a collapsible block (required tags, line bend presets). A tab is a
// list of these, so the search can filter it and the other tab can count its matches without being
// drawn.
export interface SettingsEntry {
  key: string
  // The header the entry sits under, or the title of the block.
  section: string
  // What the search matches: the label and the hover text.
  text: string
  node: ReactNode
  // Drawn as a collapsible section of its own instead of a row under a header.
  block?: { defaultOpen?: boolean }
  // A Preference a diagram can set its own value of; marked in the row.
  overridable?: boolean
  // The id the section is given, for a menu item that scrolls to it.
  anchor?: string
}

// Every word of the query is somewhere in the entry's text or section name.
export function entryMatches(entry: SettingsEntry, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const haystack = `${entry.section} ${entry.text}`.toLowerCase()
  return words.every((word) => haystack.includes(word))
}

export function filterEntries(entries: readonly SettingsEntry[], query: string): SettingsEntry[] {
  return entries.filter((entry) => entryMatches(entry, query))
}

export interface SettingsSectionGroup {
  section: string
  anchor?: string
  rows: SettingsEntry[]
  blocks: SettingsEntry[]
}

// Sections in the order they first appear; blocks apart from rows, so a header is never drawn over
// a block that has its own title.
export function groupBySection(entries: readonly SettingsEntry[]): SettingsSectionGroup[] {
  const groups: SettingsSectionGroup[] = []
  for (const entry of entries) {
    let group = groups.find((g) => g.section === entry.section)
    if (!group) {
      group = { section: entry.section, rows: [], blocks: [] }
      groups.push(group)
    }
    if (entry.anchor) group.anchor = entry.anchor
    if (entry.block) group.blocks.push(entry)
    else group.rows.push(entry)
  }
  return groups
}
