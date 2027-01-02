import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { CompareSession } from '@shared/compare/session'
import { chord, diagramOf, entity, measureElements, menu, open, select, tap } from './undoFixtures'

// "What have I changed?": the menu and the close prompt answer with the one comparison.

beforeAll(measureElements)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const saved = diagramOf([entity('a', 'Billing', 0), entity('b', 'Orders', 300)])

async function removeFirst(root: HTMLElement): Promise<void> {
  await select(root, 'a')
  tap('Delete')
  await waitFor(() => expect(root.querySelectorAll('.react-flow__node')).toHaveLength(1))
}

async function opened(reread: () => Promise<unknown> = async () => saved): Promise<
  Awaited<ReturnType<typeof open>> & {
    openCompareWindow: ReturnType<typeof vi.fn<(session: CompareSession) => Promise<void>>>
  }
> {
  const openCompareWindow = vi.fn<(session: CompareSession) => Promise<void>>(async () => {})
  const canvas = await open(saved, { openCompareWindow, rereadDiagramForDiff: vi.fn(reread) })
  return { ...canvas, openCompareWindow }
}

describe('changes since the last save', () => {
  it('opens the saved file against the diagram as it is', async () => {
    const { container, openCompareWindow } = await opened()
    await removeFirst(container)
    menu('View', 'Changes', 'Changes since last save…')
    await waitFor(() => expect(openCompareWindow).toHaveBeenCalledTimes(1))
    const session = openCompareWindow.mock.calls[0][0]
    expect(session.diagramPath).toBe('/demo/test.chd')
    expect(session.base.nodes.map((n) => n.id)).toEqual(['a', 'b'])
    expect(session.next.nodes.map((n) => n.id)).toEqual(['b'])
    expect(session.title).toBe('Changes since last save: test.chd (saved → now)')
  })

  it('says so when the saved file cannot be read', async () => {
    const { openCompareWindow } = await opened(async () => null)
    menu('View', 'Changes', 'Changes since last save…')
    await screen.findByText('The saved file could not be read, so there is nothing to compare.')
    expect(openCompareWindow).not.toHaveBeenCalled()
  })

  it('is nothing after undoing back to the saved version', async () => {
    const canvas = await opened()
    await removeFirst(canvas.container)
    chord('z')
    await waitFor(() =>
      expect(canvas.container.querySelectorAll('.react-flow__node')).toHaveLength(2)
    )
    await canvas.requestClose()
    expect(canvas.api.requestCloseDecision).not.toHaveBeenCalled()
  })

  it('is what the close prompt tells', async () => {
    const canvas = await opened()
    await removeFirst(canvas.container)
    await canvas.requestClose()
    expect(canvas.api.requestCloseDecision).toHaveBeenCalledWith('Removed: 1 element')
  })
})
