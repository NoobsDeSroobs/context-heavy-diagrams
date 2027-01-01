import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SettingsEntryList from '../settings/SettingsEntryList'
import { useDiagramSettingsEntries, type DiagramSettingsInput } from './useDiagramSettingsEntries'

// The font list reads from the diagram context, and the three sections have tests of their own.
vi.mock('../styling/useFontOptions', () => ({ useFontOptions: () => [] }))
vi.mock('../tagging/RequiredTagsSection', () => ({ default: () => <div>tags</div> }))
vi.mock('../nodes/GravityPresetsSection', () => ({ default: () => <div>presets</div> }))
vi.mock('../edges/EdgeDirectionSetsSection', () => ({ default: () => <div>sets</div> }))

afterEach(cleanup)

function input(over: Partial<DiagramSettingsInput> = {}): DiagramSettingsInput {
  return {
    maxConnectionPointsPerSide: undefined,
    preferencesDefault: 12,
    onChangeMaxConnectionPoints: vi.fn(),
    fontFamily: undefined,
    preferencesFontFamily: undefined,
    onChangeFontFamily: vi.fn(),
    edgeLabelBackground: undefined,
    onChangeEdgeLabelBackground: vi.fn(),
    requiredTags: [],
    usedTags: [],
    onChangeRequiredTags: vi.fn(),
    tagCascade: {} as DiagramSettingsInput['tagCascade'],
    gravityPresets: [],
    onChangeGravityPresets: vi.fn(),
    gravityPresetsUserDefault: undefined,
    onSetGravityPresetsUserDefault: vi.fn(),
    onClearGravityPresetsUserDefault: vi.fn(),
    edgeDirectionSets: [],
    activeEdgeDirectionSetId: undefined,
    onSwitchEdgeDirectionSet: vi.fn(),
    defaultEdgeDirectionSetId: undefined,
    onSetDefaultEdgeDirectionSet: vi.fn(),
    onCreateEdgeDirectionSet: vi.fn(),
    onDuplicateEdgeDirectionSet: vi.fn(),
    onRenameEdgeDirectionSet: vi.fn(),
    onUpdateEdgeDirectionSetStyle: vi.fn(),
    onDeleteEdgeDirectionSet: vi.fn(),
    ...over
  }
}

function Tab(props: DiagramSettingsInput): React.JSX.Element {
  return <SettingsEntryList entries={useDiagramSettingsEntries(props)} />
}

describe('the Diagram settings tab', () => {
  it('groups the rows under Connections, Text and Edge labels, then the three blocks', () => {
    render(<Tab {...input()} />)
    const headings = screen.getAllByRole('heading').map((h) => h.textContent)
    expect(headings).toEqual(['Connections', 'Text', 'Edge labels'])
    for (const title of ['Required tags', 'Line bend presets', 'Edge direction sets']) {
      expect(screen.getByRole('button', { name: new RegExp(title) })).toBeTruthy()
    }
  })

  it('says a diagram uses my default for the connection points until it sets its own', () => {
    render(<Tab {...input()} />)
    expect(screen.getByText('my default')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
    expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('12')
  })

  it('shows what is set for this diagram, with the way back and the default', () => {
    const onChangeMaxConnectionPoints = vi.fn()
    render(<Tab {...input({ maxConnectionPointsPerSide: 16, onChangeMaxConnectionPoints })} />)
    expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('16')
    expect(screen.getByText('mine is 12')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(onChangeMaxConnectionPoints).toHaveBeenCalledWith(undefined)
  })

  it('writes a typed limit for this diagram', () => {
    const onChangeMaxConnectionPoints = vi.fn()
    render(<Tab {...input({ onChangeMaxConnectionPoints })} />)
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '8' } })
    expect(onChangeMaxConnectionPoints).toHaveBeenCalledWith(8)
  })
})
