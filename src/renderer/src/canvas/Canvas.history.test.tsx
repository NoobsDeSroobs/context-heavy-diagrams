import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SaveDocumentRequest } from '@shared/document/documentSave'
import {
  diagramOf,
  elementMenu,
  entity,
  fill,
  menu,
  open,
  select,
  tap,
  twoEntities
} from './undoFixtures'

// The history panel: the steps, the versions locked among them, and going back to one.

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const press = (key: string): boolean => fireEvent.keyDown(window, { key, ctrlKey: true })

const panel = (): HTMLElement => document.querySelector('.history-panel') as HTMLElement
const list = (name: string): HTMLElement => within(panel()).getByRole('list', { name })
const words = (): string[] =>
  [...list('Steps').querySelectorAll('.history-words')].map((el) => el.textContent ?? '')
const click = (name: string | RegExp): boolean =>
  fireEvent.click(within(panel()).getByRole('button', { name }))

const rename = async (from: string, to: string): Promise<void> => {
  fireEvent.doubleClick(within(canvas()).getByText(from))
  fill(document.querySelector('.react-flow__node textarea') as Element, to)
  await act(async () => {})
}
const canvas = (): HTMLElement => document.querySelector('.react-flow') as HTMLElement
const shows = (label: string): boolean => within(canvas()).queryByText(label) !== null

describe('the history panel', () => {
  it('lists the steps and goes to the one picked', async () => {
    await open()
    menu('Edit', 'History…')
    expect(words()).toEqual(['Start of history'])

    await rename('Billing', 'Invoicing')
    await rename('Ticketing', 'Support')
    expect(words()).toEqual([
      'Renamed “Ticketing” to “Support”',
      'Renamed “Billing” to “Invoicing”',
      'Start of history'
    ])

    click(/^Start of history/)
    await act(async () => {})
    expect(shows('Billing') && shows('Ticketing')).toBe(true)
    click(/^Renamed “Ticketing”/)
    await act(async () => {})
    expect(shows('Invoicing') && shows('Support')).toBe(true)
  })

  it('goes back to a locked version as a step that undo takes back', async () => {
    await open()
    menu('Edit', 'History…')
    await rename('Billing', 'Invoicing')
    click('Lock this version')
    expect(within(panel()).getByRole('button', { name: 'This version is locked' })).toBeTruthy()
    await rename('Invoicing', 'Accounts')
    fill(within(list('Locked versions')).getByRole('textbox'), 'Before the split')

    fireEvent.click(within(list('Locked versions')).getByRole('button', { name: 'Restore' }))
    await act(async () => {})
    expect(shows('Invoicing')).toBe(true)
    expect(words()).toHaveLength(4)

    press('z')
    await act(async () => {})
    expect(shows('Accounts')).toBe(true)
    expect((within(list('Locked versions')).getByRole('textbox') as HTMLInputElement).value).toBe(
      'Before the split'
    )
  })

  it('asks a second time before letting go of a version that is nowhere else', async () => {
    await open()
    menu('Edit', 'History…')
    await rename('Billing', 'Invoicing')
    click('Lock this version')
    press('z')
    await act(async () => {})
    await rename('Billing', 'Accounts')

    const locked = list('Locked versions')
    fireEvent.click(within(locked).getByRole('button', { name: 'Remove' }))
    fireEvent.click(within(locked).getByRole('button', { name: 'Remove for good?' }))
    expect(within(panel()).queryByRole('list', { name: 'Locked versions' })).toBeNull()
  })

  it('says so when a restored version changes what a set hides', async () => {
    const diagram = twoEntities({ visibilitySets: [{ id: 'v', name: 'Later' }] })
    diagram.nodes[0] = { ...diagram.nodes[0], visibilitySetIds: ['v'] }
    await open(diagram)
    menu('Edit', 'History…')
    click('Lock this version')
    await rename('Billing', 'Invoicing')
    fireEvent.click(screen.getByRole('button', { name: 'Show visibility sets' }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Later/ }))
    await act(async () => {})

    fireEvent.click(within(list('Locked versions')).getByRole('button', { name: 'Restore' }))
    await screen.findByText('Restoring changed 1 element hidden by the set Later.')
  })
})

describe('restoring a version from before a note', () => {
  const saved = (notes: Record<string, { path: string; stamp: string }>): object => ({
    status: 'saved',
    hubWritten: true,
    hubStamp: '2:2',
    notes,
    skippedMoves: [],
    warnings: [],
    conflicts: [],
    remaining: { hub: false, nodeIds: [] },
    deletedNotes: []
  })

  it('takes the link away and leaves the file, also when the element is then removed', async () => {
    const saveDocument = vi
      .fn()
      .mockResolvedValueOnce(saved({ a: { path: 'test/notes/Billing-a.md', stamp: '2:2' } }))
      .mockResolvedValue(saved({}))
    const { container } = await open(diagramOf([entity('a', 'Billing', 0)]), {
      saveDocument,
      readNotesWithStamp: vi.fn().mockResolvedValue({ content: '', stamp: null })
    })
    const request = (n: number): SaveDocumentRequest => saveDocument.mock.calls[n][0]
    const save = async (times: number): Promise<void> => {
      press('s')
      await waitFor(() => expect(saveDocument).toHaveBeenCalledTimes(times))
      await act(async () => {})
    }

    menu('Edit', 'History…')
    click('Lock this version')
    elementMenu(container, 'a', 'Open note')
    await waitFor(() => expect(document.querySelector('.notes-panel-toolbar')).toBeTruthy())
    const toolbar = document.querySelector('.notes-panel-toolbar') as HTMLElement
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Edit' }))
    fill(document.querySelector('.notes-panel-textarea') as Element, 'Why this exists')
    await save(1)

    menu('Edit', 'History…')
    fireEvent.click(within(list('Locked versions')).getByRole('button', { name: 'Restore' }))
    await act(async () => {})
    await select(container, 'a')
    tap('Delete')
    await waitFor(() => expect(container.querySelector('.react-flow__node')).toBeNull())
    await save(2)

    expect(request(1).ops).toEqual([])
    expect(request(1).deleteNotes ?? []).toEqual([])
  })
})
