import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SettingsPanel from './SettingsPanel'
import type { SettingsEntry } from './settingsEntries'

afterEach(cleanup)

const diagram: SettingsEntry[] = [
  {
    key: 'font',
    section: 'Text',
    text: 'Font used for every label',
    node: <div>Diagram font</div>
  },
  {
    key: 'tags',
    section: 'Required tags',
    text: 'tags values',
    block: { defaultOpen: true },
    node: <div>Tags body</div>
  }
]
const preferences: SettingsEntry[] = [
  { key: 'zoom', section: 'Canvas', text: 'Zoom limit', node: <div>Zoom row</div> },
  {
    key: 'default-font',
    section: 'Text',
    text: 'Default font',
    overridable: true,
    node: <div>Default font row</div>
  },
  { key: 'ai', section: 'AI', text: 'Show AI menu font', node: <div>AI row</div> }
]

function panel(tab: 'diagram' | 'preferences', onTab = vi.fn(), onClose = vi.fn()): void {
  render(
    <SettingsPanel
      tab={tab}
      onTab={onTab}
      onClose={onClose}
      diagramEntries={diagram}
      preferenceEntries={preferences}
    />
  )
}

describe('the settings panel', () => {
  it('shows the entries of the selected tab under their headers, and only those', () => {
    panel('preferences')
    expect(screen.getByText('Zoom row')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Canvas' })).toBeTruthy()
    expect(screen.queryByText('Diagram font')).toBeNull()
  })

  it('marks the selected tab and switches on a click, naming the tier of each tab', () => {
    const onTab = vi.fn()
    panel('diagram', onTab)
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false'])
    expect(tabs[0].textContent).toContain('Changes the diagram')
    expect(tabs[1].textContent).toContain('Changes how you interact')
    fireEvent.click(tabs[1])
    expect(onTab).toHaveBeenCalledWith('preferences')
  })

  it('closes from the close button', () => {
    const onClose = vi.fn()
    panel('diagram', vi.fn(), onClose)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('filters only the tab it is on, and counts what the other tab would find', () => {
    panel('preferences')
    fireEvent.change(screen.getByLabelText('Search settings'), { target: { value: 'font' } })
    // Two preferences match (Default font, and Show AI menu by its words); the diagram has one.
    expect(screen.queryByText('Zoom row')).toBeNull()
    expect(screen.getByText('Default font row')).toBeTruthy()
    expect(screen.getByText('AI row')).toBeTruthy()
    const [diagramTab, preferencesTab] = screen.getAllByRole('tab')
    expect(diagramTab.textContent).toContain('1')
    expect(preferencesTab.textContent).toContain('2')
    // The diagram's own font row is not shown among the preferences.
    expect(screen.queryByText('Diagram font')).toBeNull()
  })

  it('says so when the tab has no match, and links to the tab that has', () => {
    const onTab = vi.fn()
    panel('diagram', onTab)
    fireEvent.change(screen.getByLabelText('Search settings'), { target: { value: 'zoom' } })
    expect(screen.getByText(/Nothing in Diagram settings for/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '1 in Preferences →' }))
    expect(onTab).toHaveBeenCalledWith('preferences')
  })

  it('shows no counts while nothing is searched for', () => {
    panel('diagram')
    expect(screen.queryByLabelText(/matches/)).toBeNull()
  })

  it('marks a preference a diagram can override', () => {
    panel('preferences')
    expect(screen.getByText('Default font row').closest('.settings-overridable')).not.toBeNull()
    expect(screen.getByText('Zoom row').closest('.settings-overridable')).toBeNull()
  })

  it('draws a block as a collapsible section with its own title', () => {
    panel('diagram')
    expect(screen.getByRole('button', { name: /Required tags/ })).toBeTruthy()
    expect(screen.getByText('Tags body')).toBeTruthy()
  })
})
