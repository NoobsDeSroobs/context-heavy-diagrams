import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_PREFERENCES, normalizePreferences } from '@shared/preferences/preferences'
import SettingsEntryList from '../settings/SettingsEntryList'
import { usePreferenceEntries, type PreferenceEntriesInput } from './usePreferenceEntries'

// The tab's font list and metamodels folder read from the diagram context and the bridge, which
// are not what is tested here.
vi.mock('../styling/useFontOptions', () => ({ useFontOptions: () => [] }))
vi.mock('../conformance/MetamodelsFolderSection', () => ({ default: () => null }))

afterEach(cleanup)

// The Preferences tab as the panel draws it: its entries, under their headers.
function PreferencesTab(props: PreferenceEntriesInput): React.JSX.Element {
  return <SettingsEntryList entries={usePreferenceEntries(props)} />
}

function hoverCardBoxes(prefs: PreferenceEntriesInput['preferences']): string[] {
  const { container } = render(
    <PreferencesTab preferences={prefs} onChange={vi.fn()} onReset={vi.fn()} />
  )
  const row = [...container.querySelectorAll('.property-field')].find((r) =>
    r.textContent?.startsWith('Hover card')
  )
  return [...(row?.querySelectorAll('input') ?? [])].map((input) => input.value)
}

describe('the hover card size row', () => {
  it('shows the defaults, also for stored preferences written before the fields existed', () => {
    expect(hoverCardBoxes(DEFAULT_PREFERENCES)).toEqual(['340', '260'])
    cleanup()
    expect(hoverCardBoxes(normalizePreferences({ minZoom: 0.2 }))).toEqual(['340', '260'])
  })

  it('has the width and the height on one row', () => {
    const { container } = render(
      <PreferencesTab preferences={DEFAULT_PREFERENCES} onChange={vi.fn()} onReset={vi.fn()} />
    )
    const rows = [...container.querySelectorAll('.property-field')].filter((r) =>
      r.textContent?.includes('Hover card')
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].textContent).toContain('Width')
    expect(rows[0].textContent).toContain('Height')
  })
})

describe('the undo steps row', () => {
  it('writes the number held within its range', () => {
    const onChange = vi.fn()
    const { container } = render(
      <PreferencesTab preferences={DEFAULT_PREFERENCES} onChange={onChange} onReset={vi.fn()} />
    )
    const row = [...container.querySelectorAll('.property-field')].find((r) =>
      r.textContent?.startsWith('Undo steps')
    )
    const input = row?.querySelector('input') as HTMLInputElement
    expect(input.value).toBe('100')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '2' } })
    expect(onChange).toHaveBeenLastCalledWith({ undoSteps: 10 })
    fireEvent.change(input, { target: { value: '250' } })
    expect(onChange).toHaveBeenLastCalledWith({ undoSteps: 250 })
    expect(input.value).toBe('250')
  })
})

describe('the beta features group', () => {
  const beta = [
    {
      id: 'loops',
      label: 'Loop kinds',
      description: 'Steps that say how they repeat.',
      reviewBy: '2027-03-01'
    }
  ]

  it('is left out when the release has no beta', () => {
    const { container } = render(
      <PreferencesTab preferences={DEFAULT_PREFERENCES} onChange={vi.fn()} onReset={vi.fn()} />
    )
    expect(container.querySelector('#beta-features')).toBeNull()
  })

  it('lists each beta, marked beta and off until switched on', () => {
    const { container } = render(
      <PreferencesTab
        preferences={normalizePreferences({})}
        betaFeatures={beta}
        onChange={vi.fn()}
        onReset={vi.fn()}
      />
    )
    const group = container.querySelector('#beta-features')
    expect(group?.textContent).toContain('Loop kinds (beta)')
    expect(group?.textContent).toContain('Reviewed by 2027-03-01')
    expect(group?.querySelector('input')?.checked).toBe(false)
  })

  it('switches a beta on by writing its flag, keeping the others', () => {
    const onChange = vi.fn()
    const { container } = render(
      <PreferencesTab
        preferences={{ ...DEFAULT_PREFERENCES, features: { other: true } }}
        betaFeatures={beta}
        onChange={onChange}
        onReset={vi.fn()}
      />
    )
    fireEvent.click(container.querySelector('#beta-features input') as HTMLInputElement)
    expect(onChange).toHaveBeenCalledWith({ features: { other: true, loops: true } })
  })
})

describe('Reset preferences', () => {
  it('is last on the tab and resets only once confirmed', () => {
    const onReset = vi.fn()
    const { getByRole, queryByRole } = render(
      <PreferencesTab preferences={DEFAULT_PREFERENCES} onChange={vi.fn()} onReset={onReset} />
    )
    fireEvent.click(getByRole('button', { name: 'Reset preferences…' }))
    fireEvent.click(getByRole('button', { name: 'Cancel' }))
    expect(onReset).not.toHaveBeenCalled()
    fireEvent.click(getByRole('button', { name: 'Reset preferences…' }))
    fireEvent.click(getByRole('button', { name: 'Reset' }))
    expect(onReset).toHaveBeenCalledTimes(1)
    expect(queryByRole('button', { name: 'Cancel' })).toBeNull()
  })
})
