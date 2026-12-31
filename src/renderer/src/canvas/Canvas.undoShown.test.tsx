import { cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  chord,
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

// Undo shows what it did, and the history says which versions were saved.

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

const linked = (): ReturnType<typeof diagramOf> =>
  diagramOf([entity('a', 'Billing', 0, { data: { label: 'Billing', linkedDiagram: 'other.chd' } })])
const rows = (): string[] =>
  [...document.querySelectorAll('.history-row')].map((row) =>
    [
      row.querySelector('.history-words')?.textContent,
      row.querySelector('.history-saved')?.className
    ]
      .filter(Boolean)
      .join(' | ')
  )

describe('undo and redo show what they did', () => {
  it('flashes an element that changed, on undo and on redo', async () => {
    const { container } = await open(linked())
    elementMenu(container, 'a', 'Remove link')
    await Promise.resolve()

    chord('z')
    await waitFor(() => expect(flashed).toHaveBeenCalledWith('a'))
    flashed.mockClear()
    chord('z', { shiftKey: true })
    await waitFor(() => expect(flashed).toHaveBeenCalledWith('a'))
  })

  it('flashes what moved too', async () => {
    const { container } = await open(linked())
    const at = node(container, 'a').style.transform
    await select(container, 'a')
    fireEvent.keyDown(node(container, 'a'), { key: 'ArrowRight' })
    await waitFor(() => expect(node(container, 'a').style.transform).not.toBe(at))
    chord('z')
    await waitFor(() => expect(node(container, 'a').style.transform).toBe(at))
    await waitFor(() => expect(flashed).toHaveBeenCalledWith('a'))
  })

  it('flashes an element brought back', async () => {
    const { container } = await open(linked())
    await select(container, 'a')
    tap('Delete')
    await waitFor(() => expect(container.querySelector('.react-flow__node')).toBeNull())
    chord('z')
    await waitFor(() => expect(flashed).toHaveBeenCalledWith('a'))
  })
})

describe('saved versions in the history', () => {
  it('marks what was opened, and what each save wrote', async () => {
    const { container } = await open(linked())
    menu('Edit', 'History…')
    expect(rows()).toEqual(['Start of history | history-saved is-last'])

    elementMenu(container, 'a', 'Remove link')
    await waitFor(() => expect(rows()).toHaveLength(2))
    chord('s')
    await waitFor(() => expect(rows()[0]).toContain('history-saved is-last'))
    expect(rows()[1]).toBe('Start of history | history-saved is-earlier')
  })
})
