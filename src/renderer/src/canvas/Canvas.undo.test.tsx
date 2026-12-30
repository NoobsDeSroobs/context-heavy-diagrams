import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DiagramFile } from '@shared/diagram'
import { renderCanvas } from './canvasHarness'
import { checkUndo, savingBridge } from './undoCheck'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const entity = (id: string, label: string, x: number): DiagramFile['nodes'][number] => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  size: { width: 140, height: 60 },
  zIndex: 40,
  data: { label }
})

const diagram = (): DiagramFile => ({
  version: 1,
  nodes: [entity('a', 'Billing', 0), entity('b', 'Ticketing', 300)],
  edges: []
})

async function open(): Promise<ReturnType<typeof renderCanvas>> {
  const rendered = renderCanvas(diagram(), savingBridge())
  await screen.findByText('Billing')
  return rendered
}

const entities = (container: HTMLElement): number =>
  container.querySelectorAll('.entity-node').length

describe('what undo covers', () => {
  it('adding an element', async () => {
    const { api, container } = await open()
    await checkUndo(api, async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Entity' }))
      await waitFor(() => expect(entities(container)).toBe(3))
    })
  })

  it('renaming an element', async () => {
    const { api, container } = await open()
    await checkUndo(api, async () => {
      fireEvent.doubleClick(screen.getByText('Billing'))
      const input = container.querySelector('.entity-node-label-input') as HTMLTextAreaElement
      fireEvent.change(input, { target: { value: 'Invoicing' } })
      fireEvent.blur(input)
      await screen.findByText('Invoicing')
    })
  })

  it('moving an element with the arrow keys', async () => {
    const { api, container } = await open()
    await checkUndo(
      api,
      async () => {
        const node = container.querySelector('.react-flow__node') as HTMLElement
        fireEvent.click(node)
        await waitFor(() =>
          expect(container.querySelectorAll('.react-flow__node.selected')).toHaveLength(1)
        )
        const before = node.style.transform
        fireEvent.keyDown(node, { key: 'ArrowRight' })
        await waitFor(() => expect(node.style.transform).not.toBe(before))
      },
      'not undone yet'
    )
  })
})
