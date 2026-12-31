import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { diagramOf, entity, measureElements, menu, open } from './undoFixtures'

beforeAll(measureElements)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const press = (key: string): boolean => fireEvent.keyDown(window, { key, ctrlKey: true })

describe('removing a missing file from Diagnostics', () => {
  it('takes the reference away at once, and undo brings it and its row back', async () => {
    await open(
      diagramOf([
        entity('a', 'Billing', 0, { data: { label: 'Billing', linkedDiagram: 'gone.chd' } })
      ]),
      {
        listMetamodels: vi.fn().mockResolvedValue([]),
        checkResourceFiles: vi.fn(async (_path: string, paths: string[]) =>
          paths.map((p) => ({ relativePath: p, resolvedPath: p, found: false }))
        )
      }
    )
    await act(async () => {})
    menu('View', 'Diagnostics (1)')
    const row = (): HTMLElement | null => screen.queryByText('not found: gone.chd')
    await screen.findByText('not found: gone.chd')

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    await act(async () => {})
    expect(row()).toBeNull()

    press('z')
    await act(async () => {})
    expect(row()).not.toBeNull()
  })
})
