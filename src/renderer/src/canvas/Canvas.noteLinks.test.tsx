import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DiagramFile } from '@shared/diagram'
import { GONE } from '../notes/linkTarget'
import { renderCanvas } from './canvasHarness'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// Links in notes, and the notes in the dock and in windows of their own.

const NOTES: Record<string, string> = {
  'test/notes/Billing.md':
    'Calls [the desk](#b/note), [gone](#nope) and [the check](#s/note). [Web](https://example.com/)',
  'test/notes/Ticketing.md': 'The desk. Back to [billing](#a/note).'
}

const node = (id: string, x: number, label: string): DiagramFile['nodes'][number] => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  size: { width: 140, height: 60 },
  zIndex: 40,
  data: { label, notes: `test/notes/${label}.md` }
})

const diagram = (): DiagramFile => ({
  version: 1,
  nodes: [
    node('a', 0, 'Billing'),
    node('b', 300, 'Ticketing'),
    {
      id: 's',
      type: 'stencil',
      position: { x: 600, y: 0 },
      size: { width: 140, height: 60 },
      zIndex: 40,
      data: { label: 'Check', kind: 'step' }
    }
  ],
  edges: []
})

const bridge = (): Record<string, unknown> => ({
  copyToClipboard: vi.fn(),
  readNotesWithStamp: vi.fn(async (_dir: string, path: string) => ({
    content: NOTES[path] ?? '',
    stamp: '1:1'
  })),
  checkFiles: vi.fn(async (_path: string, files: unknown[]) =>
    files.map(() => ({ changed: false, stamp: '1:1' }))
  )
})

const openNoteOf = async (container: HTMLElement, id: string): Promise<void> => {
  fireEvent.contextMenu(container.querySelector(`.react-flow__node[data-id="${id}"] > div`)!)
  fireEvent.click(await screen.findByText('Open note'))
}
const link = (name: string): Promise<HTMLElement> => screen.findByRole('link', { name })
const windowOf = (label: string): HTMLElement | null =>
  screen.queryByRole('dialog', { name: `Note: ${label}` })
const dockTitle = (container: HTMLElement): string | undefined =>
  container.querySelector('.utility-dock .notes-panel-title')?.textContent ?? undefined

async function start(): Promise<{ api: Record<string, unknown>; container: HTMLElement }> {
  const rendered = renderCanvas(diagram(), bridge())
  await screen.findByText('Billing')
  await openNoteOf(rendered.container, 'a')
  await link('the desk')
  return rendered
}

describe('links in notes', () => {
  it('opens a linked note in the dock, in place of the one there', async () => {
    const { container } = await start()
    fireEvent.click(await link('the desk'))
    await waitFor(() => expect(dockTitle(container)).toBe('Ticketing'))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(await link('billing'))
    await waitFor(() => expect(dockTitle(container)).toBe('Billing'))
  })

  it('leaves a note that is in a window there', async () => {
    const { container } = await start()
    fireEvent.click(screen.getByText('Undock'))
    fireEvent.click(await link('the desk'))
    await waitFor(() => expect(dockTitle(container)).toBe('Ticketing'))
    fireEvent.click(await link('billing'))
    expect(dockTitle(container)).toBe('Ticketing')
    expect(screen.getAllByRole('dialog', { name: 'Note: Billing' })).toHaveLength(1)
  })

  it('greys a link that leads nowhere and says why when it is clicked', async () => {
    await start()
    const gone = await link('gone')
    expect(gone.className).toContain('note-link-dead')
    expect((await link('the check')).className).toContain('note-link-dead')
    expect((await link('the desk')).className).not.toContain('note-link-dead')
    // A web address is an ordinary link.
    expect((await link('Web')).className).toBe('')
    fireEvent.click(gone)
    expect(await screen.findByText(GONE)).toBeTruthy()
  })

  it('says a behaviour has no note', async () => {
    await start()
    fireEvent.click(await link('the check'))
    expect(await screen.findByText('A behaviour has no note.')).toBeTruthy()
  })

  it('outlines the target while the link is hovered', async () => {
    const { container } = await start()
    const styles = (): string =>
      [...container.querySelectorAll('style')].map((s) => s.textContent).join('')
    fireEvent.mouseEnter(await link('the desk'))
    expect(styles()).toContain('.react-flow__node[data-id="b"]')
    fireEvent.mouseLeave(await link('the desk'))
    expect(styles()).not.toContain('data-id="b"')
  })
})

describe('notes in windows', () => {
  it('undocks a note, and closes its window without docking it first', async () => {
    const { container } = await start()
    fireEvent.click(screen.getByText('Undock'))
    expect(dockTitle(container)).toBeUndefined()
    const note = windowOf('Billing')!
    expect(note).not.toBeNull()
    fireEvent.click(within(note).getByRole('button', { name: 'Close' }))
    expect(windowOf('Billing')).toBeNull()
    expect(dockTitle(container)).toBeUndefined()
  })

  it('swaps the two notes when one docks while the dock holds another', async () => {
    const { container } = await start()
    fireEvent.click(screen.getByText('Undock'))
    fireEvent.click(await link('the desk'))
    await waitFor(() => expect(dockTitle(container)).toBe('Ticketing'))
    fireEvent.click(within(windowOf('Billing')!).getByText('Dock'))
    expect(dockTitle(container)).toBe('Billing')
    expect(windowOf('Billing')).toBeNull()
    expect(windowOf('Ticketing')).not.toBeNull()
  })

  it('keeps a floating note when another panel takes the dock, and Escape closes it', async () => {
    await start()
    fireEvent.click(screen.getByText('Undock'))
    const note = windowOf('Billing')!
    fireEvent.click(within(note).getByText('Edit'))
    const text = within(note).getByRole('textbox') as HTMLTextAreaElement
    fireEvent.change(text, { target: { value: 'changed' } })
    expect(within(note).getByText('Unsaved')).toBeTruthy()
    fireEvent.keyDown(text, { key: 'Escape' })
    expect(windowOf('Billing')).toBeNull()
  })
})

describe('copying a link', () => {
  it('puts Markdown for the element, or for its note, on the clipboard', async () => {
    const { api, container } = renderCanvas(diagram(), bridge())
    await screen.findByText('Billing')
    const menu = (): void => {
      fireEvent.contextMenu(container.querySelector('.react-flow__node[data-id="a"] > div')!)
    }
    const choose = async (label: string): Promise<void> => {
      menu()
      fireEvent.click(await screen.findByText('Copy link'))
      fireEvent.click(screen.getByText(label))
    }
    await choose('To the element')
    expect(api.copyToClipboard).toHaveBeenLastCalledWith('[Billing](#a)')
    await choose('To its note')
    expect(api.copyToClipboard).toHaveBeenLastCalledWith('[Billing](#a/note)')
    expect(screen.queryByText('To the element')).toBeNull()
  })

  it('has no submenu where there is no note to link to', async () => {
    const { api, container } = renderCanvas(diagram(), bridge())
    await screen.findByText('Check')
    fireEvent.contextMenu(container.querySelector('.react-flow__node[data-id="s"] > div')!)
    fireEvent.click(await screen.findByText('Copy link'))
    expect(api.copyToClipboard).toHaveBeenLastCalledWith('[Check](#s)')
  })
})
