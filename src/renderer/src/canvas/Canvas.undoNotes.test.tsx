import { act, cleanup, fireEvent, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { diagramOf, elementMenu, entity, measureElements, menu, open } from './undoFixtures'

// Note text in the undo history.

const flashed = vi.fn()

beforeAll(() => {
  measureElements()
  // jsdom animates nothing.
  Object.assign(HTMLElement.prototype, {
    animate(this: HTMLElement) {
      flashed(this.dataset.id)
    }
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  flashed.mockClear()
})

const press = (key: string, extra: Record<string, boolean> = {}): boolean =>
  fireEvent.keyDown(window, { key, ctrlKey: true, ...extra })

const editor = (): HTMLTextAreaElement =>
  document.querySelector('.notes-panel-textarea') as HTMLTextAreaElement
const panel = (): HTMLElement => document.querySelector('.notes-panel') as HTMLElement
const button = (name: string): HTMLElement => within(panel()).getByRole('button', { name })
const type = (text: string): boolean => fireEvent.change(editor(), { target: { value: text } })
const words = (): string[] =>
  [...document.querySelectorAll('.history-words')].map((el) => el.textContent ?? '')

// A diagram with one element and its note, open for typing.
async function openNote(
  file = { content: 'old', stamp: '3:3' }
): Promise<Awaited<ReturnType<typeof open>>> {
  const rendered = await open(
    diagramOf([entity('a', 'Billing', 0, { data: { label: 'Billing', notes: 'notes/a.md' } })]),
    { readNotesWithStamp: vi.fn(async () => ({ ...file })) }
  )
  await reopen(rendered.container, file.content)
  return rendered
}

// The dock keeps the mode the last note was in, and holds either the note or the history.
async function reopen(root: HTMLElement, content: string): Promise<void> {
  elementMenu(root, 'a', 'Open note')
  await waitFor(() => expect(panel()).not.toBeNull())
  const edit = within(panel()).queryByRole('button', { name: 'Edit' })
  if (edit) fireEvent.click(edit)
  await waitFor(() => expect(editor().value).toBe(content.replace(/\r\n/g, '\n')))
}

describe('undo of note text', () => {
  it('is one step for one sitting at the note, and flashes the element', async () => {
    await openNote()
    type('old and')
    type('old and new')
    await act(async () => {})
    expect(flashed).not.toHaveBeenCalled()

    press('z')
    await waitFor(() => expect(editor().value).toBe('old'))
    await waitFor(() => expect(flashed).toHaveBeenCalledWith('a'))
    press('z', { shiftKey: true })
    await waitFor(() => expect(editor().value).toBe('old and new'))
    menu('Edit', 'History…')
    expect(words()).toEqual(['Edited the note of “Billing”', 'Start of history'])
  })

  it('is no step when the text ends where it started', async () => {
    await openNote()
    type('old!')
    type('old')
    await act(async () => {})
    menu('Edit', 'History…')
    expect(words()).toEqual(['Start of history'])
  })

  it('is no step either in a note with Windows line endings', async () => {
    await openNote({ content: 'one\r\ntwo', stamp: '3:3' })
    type('one\ntwo!')
    type('one\ntwo')
    await act(async () => {})
    menu('Edit', 'History…')
    expect(words()).toEqual(['Start of history'])
    expect(within(panel()).queryByText('Unsaved')).toBeNull()
  })

  it('starts a new step once the editor has been left', async () => {
    await openNote()
    type('first')
    fireEvent.blur(editor())
    type('second')
    press('z')
    await waitFor(() => expect(editor().value).toBe('first'))
    press('z')
    await waitFor(() => expect(editor().value).toBe('old'))
  })

  it('leaves nothing of the note to write once undone', async () => {
    await openNote()
    type('new')
    press('z')
    await waitFor(() => expect(editor().value).toBe('old'))
    press('s')
    await act(async () => {})
    const calls = vi.mocked(window.api.saveDocument).mock.calls
    expect(calls.flatMap(([request]) => request.ops).filter((op) => op.kind === 'write')).toEqual(
      []
    )
  })

  it('reaches a note that has been closed', async () => {
    const { container } = await openNote()
    type('new')
    fireEvent.click(button('Close'))
    press('z')
    await act(async () => {})
    await reopen(container, 'old')
    expect(editor().value).toBe('old')
  })

  it('takes back what was read from a file changed outside', async () => {
    const file = { content: 'old', stamp: '3:3' }
    const { container } = await openNote(file)
    fireEvent.click(button('Close'))
    await act(async () => {})
    Object.assign(file, { content: 'theirs', stamp: '4:4' })
    await reopen(container, 'theirs')

    press('z')
    await waitFor(() => expect(editor().value).toBe('old'))
    // Unsaved, and judged against the file as it was: saving asks before writing over it.
    press('s')
    await waitFor(() => expect(window.api.saveDocument).toHaveBeenCalled())
    const [request] = vi.mocked(window.api.saveDocument).mock.calls[0]
    expect(request.ops).toMatchObject([{ kind: 'write', content: 'old', expectedStamp: '3:3' }])
    menu('Edit', 'History…')
    expect(words()).toContain('Reloaded the note of “Billing”')
  })
})
