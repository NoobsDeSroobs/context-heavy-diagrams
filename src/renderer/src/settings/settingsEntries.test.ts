import { describe, expect, it } from 'vitest'
import { entryMatches, filterEntries, groupBySection, type SettingsEntry } from './settingsEntries'

const entry = (key: string, section: string, text: string, extra = {}): SettingsEntry => ({
  key,
  section,
  text,
  node: null,
  ...extra
})

describe('entryMatches', () => {
  const e = entry('font', 'Text', 'Default font Used for every label')

  it('matches every word of the query anywhere in the text or the section, case aside', () => {
    expect(entryMatches(e, 'FONT')).toBe(true)
    expect(entryMatches(e, 'label font')).toBe(true)
    expect(entryMatches(e, 'text')).toBe(true)
    expect(entryMatches(e, 'font zoom')).toBe(false)
  })

  it('matches everything for an empty query', () => {
    expect(entryMatches(e, '')).toBe(true)
    expect(entryMatches(e, '   ')).toBe(true)
  })
})

describe('groupBySection', () => {
  it('keeps the sections in order of first appearance, with blocks apart from rows', () => {
    const groups = groupBySection([
      entry('a', 'Canvas', 'a'),
      entry('b', 'Edges', 'b'),
      entry('c', 'Canvas', 'c'),
      entry('d', 'Required tags', 'd', { block: {} }),
      entry('e', 'Beta features', 'e', { anchor: 'beta-features' })
    ])
    expect(groups.map((g) => g.section)).toEqual([
      'Canvas',
      'Edges',
      'Required tags',
      'Beta features'
    ])
    expect(groups[0].rows.map((r) => r.key)).toEqual(['a', 'c'])
    expect(groups[2].rows).toEqual([])
    expect(groups[2].blocks.map((r) => r.key)).toEqual(['d'])
    expect(groups[3].anchor).toBe('beta-features')
  })

  it('drops a section whose entries were all filtered out', () => {
    const entries = [entry('a', 'Canvas', 'zoom'), entry('b', 'Edges', 'routing')]
    expect(groupBySection(filterEntries(entries, 'zoom')).map((g) => g.section)).toEqual(['Canvas'])
  })
})
