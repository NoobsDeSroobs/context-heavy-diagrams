import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DiagramFile } from '@shared/diagram'
import { renderCanvas } from './canvasHarness'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// A container with a tag, holding an entity: the Ctrl-hover card is about the container, so it
// belongs over the label band, not over the body that the entity sits in.
const diagram = (): DiagramFile => ({
  version: 1,
  nodes: [
    {
      id: 'zone',
      type: 'container',
      position: { x: 0, y: 0 },
      size: { width: 400, height: 300 },
      zIndex: 10,
      metadata: { owner: { value: 'platform' } },
      data: { label: 'Zone' }
    },
    {
      id: 'api',
      type: 'entity',
      position: { x: 40, y: 80 },
      parentId: 'zone',
      size: { width: 120, height: 60 },
      zIndex: 40,
      data: { label: 'Api' }
    }
  ],
  edges: []
})

const card = (): Element | null => document.querySelector('.peek-card')

describe('the Ctrl-hover card of a container', () => {
  it('shows over the label band, and not over the rest of the container', async () => {
    renderCanvas(diagram())
    const label = await screen.findByText('Zone')
    const body = document.querySelector('.react-flow__node-container') as HTMLElement
    const band = label.closest('.container-node-label-box') as HTMLElement
    expect(band).toBeTruthy()

    // the pointer on the container's body, Ctrl held: no card
    fireEvent.mouseEnter(body, { ctrlKey: true })
    expect(card()).toBeNull()
    fireEvent.mouseLeave(body, { ctrlKey: true })

    // on the label band: the card
    fireEvent.mouseEnter(band, { ctrlKey: true })
    await waitFor(() => expect(card()).not.toBeNull())
    fireEvent.mouseLeave(band, { ctrlKey: true })
    await waitFor(() => expect(card()).toBeNull())
  })

  it('has Open note in its menu', async () => {
    renderCanvas(diagram())
    const body = await screen.findByText('Zone')
    fireEvent.contextMenu(body.closest('.container-node') as HTMLElement)
    expect(await screen.findByText('Open note')).toBeTruthy()
  })
})
