import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { chord, diagramOf, entity, measureElements, open, select } from './undoFixtures'

beforeAll(measureElements)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const diagram = diagramOf([entity('a', 'Billing', 0, { visibilitySetIds: ['p'] })], [], {
  visibilitySets: [{ id: 'p', name: 'Proposed' }]
})

const element = (container: HTMLElement): HTMLElement =>
  container.querySelector('.react-flow__node') as HTMLElement

const toggleProposed = (): void => {
  fireEvent.click(screen.getByRole('checkbox', { name: 'Show Proposed' }))
}

async function move(): Promise<HTMLElement> {
  const { container } = await open(diagram)
  await select(container, 'a')
  const before = element(container).style.transform
  fireEvent.keyDown(element(container), { key: 'ArrowRight' })
  await act(async () => {})
  expect(element(container).style.transform).not.toBe(before)
  return container
}

async function moveThenHide(): Promise<HTMLElement> {
  const container = await move()
  fireEvent.click(screen.getByRole('button', { name: 'Show visibility sets' }))
  toggleProposed()
  await waitFor(() => expect(container.querySelector('.react-flow__node.selected')).toBeNull())
  return container
}

describe('undo of a change to something hidden', () => {
  it('names the set, until it is shown', async () => {
    await moveThenHide()
    chord('z')
    await screen.findByText('Undo changed 1 element hidden by the set Proposed.')
    chord('z', { shiftKey: true })
    await screen.findByText('Redo changed 1 element hidden by the set Proposed.')
    toggleProposed()
    await waitFor(() => expect(screen.queryByText(/changed 1 element/)).toBeNull())
    // The message does not come back with the set hidden again.
    toggleProposed()
    expect(screen.queryByText(/changed 1 element/)).toBeNull()
  })

  it('does not leave the element selected', async () => {
    const container = await moveThenHide()
    chord('z')
    await screen.findByText(/changed 1 element/)
    toggleProposed()
    await waitFor(() => expect(element(container)).not.toBeNull())
    expect(container.querySelector('.react-flow__node.selected')).toBeNull()
  })

  it('says nothing about what can be seen', async () => {
    const container = await move()
    const moved = element(container).style.transform
    chord('z')
    await waitFor(() => expect(element(container).style.transform).not.toBe(moved))
    expect(screen.queryByText(/changed 1 element/)).toBeNull()
  })
})
