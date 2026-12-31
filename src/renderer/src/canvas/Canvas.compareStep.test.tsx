import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { RevertRequest } from '@shared/compare/revert'
import type { CompareSession } from '@shared/compare/session'
import {
  diagramOf,
  elementMenu,
  entity,
  measureElements,
  menu,
  node,
  open,
  select,
  tap
} from './undoFixtures'

// Comparing the diagram with a step of the history.

beforeAll(measureElements)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const editor = (): HTMLTextAreaElement =>
  document.querySelector('.notes-panel-textarea') as HTMLTextAreaElement

// One element with a note, the note typed into, and the picker open.
async function typedAndPicking(): Promise<
  ReturnType<typeof vi.fn<(session: CompareSession) => Promise<void>>>
> {
  const openCompareWindow = vi.fn<(session: CompareSession) => Promise<void>>(async () => {})
  const { container } = await open(
    diagramOf([entity('a', 'Billing', 0, { data: { label: 'Billing', notes: 'notes/a.md' } })]),
    { openCompareWindow, readNotesWithStamp: vi.fn(async () => ({ content: 'old', stamp: '1:1' })) }
  )
  elementMenu(container, 'a', 'Open note')
  const panel = await waitFor(() => document.querySelector('.notes-panel') as HTMLElement)
  fireEvent.click(await within(panel).findByRole('button', { name: 'Edit' }))
  await waitFor(() => expect(editor().value).toBe('old'))
  fireEvent.change(editor(), { target: { value: 'new' } })
  await act(async () => {})
  menu('View', 'Changes', 'Compare with a history step…')
  return openCompareWindow
}

const picker = (): HTMLElement =>
  screen.getByRole('dialog', { name: 'Compare with a history step' })
const choices = (): HTMLInputElement[] => within(picker()).getAllByRole('radio')
// The oldest step, the start of the history.
const start = (): HTMLInputElement => choices()[choices().length - 1]
const compare = (): HTMLButtonElement =>
  within(picker()).getByRole('button', { name: 'Compare' }) as HTMLButtonElement

describe('comparing with a history step', () => {
  it('opens the picked step against the canvas, with what changed in a note', async () => {
    const openCompareWindow = await typedAndPicking()
    const rows = within(picker())
      .getAllByRole('listitem')
      .map((row) => row.querySelector('.history-words')?.textContent)
    expect(rows).toEqual(['Edited the note of “Billing”', 'Start of history'])
    expect(compare().disabled).toBe(true)

    // The step the diagram is on cannot be picked.
    expect(choices().map((choice) => choice.disabled)).toEqual([true, false])
    fireEvent.click(start())
    fireEvent.click(compare())
    await waitFor(() => expect(openCompareWindow).toHaveBeenCalledOnce())
    const [session] = openCompareWindow.mock.calls[0]
    expect(session.notesContent).toEqual({
      a: { state: 'changed', preview: ['− old', '+ new'] }
    })
    expect(session.base.nodes.map((n) => n.id)).toEqual(['a'])
    expect(screen.queryByRole('dialog', { name: 'Compare with a history step' })).toBeNull()
  })

  it('puts a reverted change back as a step of its own', async () => {
    const openCompareWindow = vi.fn<(session: CompareSession) => Promise<void>>(async () => {})
    let revert: (request: RevertRequest) => void = () => {}
    const answerCompareRevert = vi.fn(async () => {})
    const { container } = await open(
      diagramOf([
        entity('a', 'Billing', 0, { data: { label: 'Billing', linkedDiagram: 'other.chd' } })
      ]),
      {
        openCompareWindow,
        answerCompareRevert,
        onCompareRevertRequest: (callback: (request: RevertRequest) => void) => {
          revert = callback
          return () => {}
        }
      }
    )
    elementMenu(container, 'a', 'Remove link')
    await Promise.resolve()
    const at = (): string => node(container, 'a').style.transform
    const first = at()
    await select(container, 'a')
    fireEvent.keyDown(node(container, 'a'), { key: 'ArrowRight' })
    fireEvent.keyUp(node(container, 'a'), { key: 'ArrowRight' })
    await waitFor(() => expect(at()).not.toBe(first))
    const moved = at()
    menu('View', 'Changes', 'Compare with a history step…')
    fireEvent.click(start())
    fireEvent.click(compare())
    await waitFor(() => expect(openCompareWindow).toHaveBeenCalledOnce())

    const [session] = openCompareWindow.mock.calls[0]
    act(() =>
      revert({ requestId: 'r', base: session.base, kind: 'node', id: 'a', change: 'modified' })
    )
    expect(answerCompareRevert).toHaveBeenCalledWith('r', { ok: true })
    menu('Edit', 'History…')
    await waitFor(() => expect(document.querySelectorAll('.history-row')).toHaveLength(4))
    // The link is back and the element has not moved.
    expect(at()).toBe(moved)
  })

  it('brings a removed element back to where it was removed from', async () => {
    const openCompareWindow = vi.fn<(session: CompareSession) => Promise<void>>(async () => {})
    let revert: (request: RevertRequest) => void = () => {}
    const { container } = await open(diagramOf([entity('a', 'Billing', 0)]), {
      openCompareWindow,
      answerCompareRevert: vi.fn(async () => {}),
      onCompareRevertRequest: (callback: (request: RevertRequest) => void) => {
        revert = callback
        return () => {}
      }
    })
    const at = (): string => node(container, 'a').style.transform
    const first = at()
    await select(container, 'a')
    fireEvent.keyDown(node(container, 'a'), { key: 'ArrowRight' })
    fireEvent.keyUp(node(container, 'a'), { key: 'ArrowRight' })
    await waitFor(() => expect(at()).not.toBe(first))
    const moved = at()
    tap('Delete')
    await waitFor(() => expect(container.querySelector('.react-flow__node')).toBeNull())

    menu('View', 'Changes', 'Compare with a history step…')
    fireEvent.click(start())
    fireEvent.click(compare())
    await waitFor(() => expect(openCompareWindow).toHaveBeenCalledOnce())

    const [session] = openCompareWindow.mock.calls[0]
    const held = session.restoreFrom!.a
    // Drawn there in the comparison too.
    expect(session.base.nodes[0].position).toEqual(held.nodes[0].position)
    expect(session.base.nodes[0].position.x).toBeGreaterThan(0)
    act(() => revert({ requestId: 'r', base: held, kind: 'node', id: 'a', change: 'removed' }))
    await waitFor(() => expect(at()).toBe(moved))
  })

  it('closes on Escape without comparing', async () => {
    const openCompareWindow = await typedAndPicking()
    fireEvent.keyDown(start(), { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Compare with a history step' })).toBeNull()
    expect(openCompareWindow).not.toHaveBeenCalled()
  })
})
