import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ReactFlowProvider, type EdgeProps } from '@xyflow/react'

const updateEdgeData = vi.fn()

vi.mock('@xyflow/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@xyflow/react')>()),
  EdgeLabelRenderer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  BaseEdge: ({ id, path }: { id: string; path: string }) => (
    <path data-testid="base-edge" data-id={id} d={path} />
  ),
  useReactFlow: () => ({
    updateEdgeData,
    screenToFlowPosition: (p: unknown) => p,
    setCenter: () => {},
    getZoom: () => 1
  })
}))

import DiagramContext, { type DiagramContextValue } from '../canvas/DiagramContext'
import LabeledEdge from './LabeledEdge'

// jsdom has no SVG geometry: the label's place is measured on the real path in a browser.
Object.defineProperty(SVGElement.prototype, 'getTotalLength', { value: () => 400 })
Object.defineProperty(SVGElement.prototype, 'getPointAtLength', {
  value: (at: number) => ({ x: at, y: 30 })
})

afterEach(() => {
  cleanup()
  updateEdgeData.mockClear()
})

const context = {
  matchHighlights: () => [],
  edgeStraightSegmentLength: 8,
  theme: 'light',
  pushSnapshot: () => {},
  beginContinuousEdit: () => {},
  endContinuousEdit: () => {},
  openContextMenu: () => {},
  gravityPresets: [],
  searchMatchIds: new Set(),
  isolateActive: false,
  isolateOpacity: 0.3,
  showCrossings: false,
  portalMark: 'tilde',
  portalNumbers: new Map(),
  edgeLengths: new Map(),
  pendingLabelEditId: null,
  clearPendingLabelEdit: () => {}
} as unknown as DiagramContextValue

// A straight edge from (0, 30) to (400, 30).
function draw(
  style: object,
  label = 'reads from',
  target: { x: number; y: number } = { x: 400, y: 30 },
  value: DiagramContextValue = context
): HTMLElement {
  const props = {
    id: 'e1',
    source: 'a',
    target: 'b',
    sourceX: 0,
    sourceY: 30,
    targetX: target.x,
    targetY: target.y,
    sourcePosition: 'right',
    targetPosition: 'left',
    selected: false,
    data: { label, style: { routingStyle: 'straight', ...style } }
  } as unknown as EdgeProps
  return render(
    <ReactFlowProvider>
      <DiagramContext.Provider value={value}>
        <div>
          <LabeledEdge {...props} />
        </div>
      </DiagramContext.Provider>
    </ReactFlowProvider>
  ).container
}

describe('a label that follows its edge', () => {
  it('draws the text on a path, with every style inline so the PNG capture keeps it', () => {
    const container = draw({ labelMode: 'following' })
    expect(container.querySelector('.edge-label-following')).not.toBeNull()
    expect(container.querySelector('.edge-label-text')).toBeNull()
    expect(container.querySelectorAll('textPath')).toHaveLength(3)
    expect(container.querySelector('textPath')?.textContent).toBe('reads from')
    for (const text of container.querySelectorAll('.edge-label-following text')) {
      expect(text.getAttribute('class')).toBeNull()
      expect(text.getAttribute('style')).toContain('text-anchor')
    }
  })

  it('flows along the segments of a step edge, one run on each it lands on', () => {
    const container = draw(
      { labelMode: 'following', routingStyle: 'step' },
      'writes the events to the queue and then reads them back',
      { x: 80, y: 200 }
    )
    // the border, the background and the text each draw every run
    const drawn = [...container.querySelectorAll('.edge-label-following textPath')]
    const runs = drawn.slice((drawn.length / 3) * 2)
    expect(runs.length).toBeGreaterThan(1)
    expect(drawn).toHaveLength(runs.length * 3)
    expect(runs.map((run) => run.textContent).join(' ')).toBe(
      'writes the events to the queue and then reads them back'
    )
    expect(container.querySelectorAll('.edge-label-following defs path')).toHaveLength(runs.length)
  })

  it('leaves the box as it is for a horizontal label and an empty one', () => {
    for (const [style, label] of [
      [{}, 'reads from'],
      [{ labelMode: 'following' }, '']
    ] as const) {
      const container = draw(style, label)
      expect(container.querySelector('.edge-label-text')).not.toBeNull()
      expect(container.querySelector('textPath')).toBeNull()
      cleanup()
    }
  })

  it('is flattened to a box to be edited on a double-click, and drawn along the edge again after', async () => {
    const container = draw({ labelMode: 'following' })
    fireEvent.doubleClick(container.querySelector('.edge-label-following text') as Element)
    const field = await waitFor(() => {
      const found = container.querySelector('textarea')
      expect(found).not.toBeNull()
      return found as HTMLTextAreaElement
    })
    expect(container.querySelector('textPath')).toBeNull()
    fireEvent.change(field, { target: { value: 'writes to' } })
    fireEvent.keyDown(field, { key: 'Enter' })
    expect(updateEdgeData).toHaveBeenCalledWith('e1', { label: 'writes to' })
    await waitFor(() => expect(container.querySelector('textPath')).not.toBeNull())
  })

  it('is drawn without a background when the diagram says none, and can still be grabbed', () => {
    const container = draw(
      { labelMode: 'following' },
      'reads from',
      { x: 400, y: 30 },
      {
        ...context,
        edgeLabelBackground: { following: 'none' }
      }
    )
    const layers = [...container.querySelectorAll<SVGElement>('.edge-label-following text')]
    expect(layers).toHaveLength(2)
    expect(layers[0].style.stroke).toBe('transparent')
    expect(layers[0].style.pointerEvents).toBe('all')
    expect(layers[1].style.stroke).toBe('none')
  })
})

describe('a horizontal label whose background is the shrinkwrap', () => {
  const shrinkwrap = {
    ...context,
    edgeLabelBackground: { horizontal: 'shrinkwrap' }
  } as DiagramContextValue

  it('is drawn as text on a path for each line, in the same way as one that follows its edge', () => {
    const container = draw({}, 'reads from\nthe queue', { x: 400, y: 30 }, shrinkwrap)
    expect(container.querySelector('.edge-label-shrinkwrap')).not.toBeNull()
    expect(container.querySelector('.edge-label-text')).toBeNull()
    // the border, the background and the text, each drawn for both lines
    expect(container.querySelectorAll('textPath')).toHaveLength(6)
    for (const text of container.querySelectorAll('.edge-label-shrinkwrap text')) {
      expect(text.getAttribute('class')).toBeNull()
    }
  })

  it('keeps the box when the diagram sets nothing, and for an empty label', () => {
    expect(draw({}, 'reads from').querySelector('.edge-label-text')).not.toBeNull()
    cleanup()
    const empty = draw({}, '', { x: 400, y: 30 }, shrinkwrap)
    expect(empty.querySelector('.edge-label-shrinkwrap')).toBeNull()
    expect(empty.querySelector('textPath')).toBeNull()
  })

  it('is flattened to a box to be edited on a double-click', async () => {
    const container = draw({}, 'reads from', { x: 400, y: 30 }, shrinkwrap)
    fireEvent.doubleClick(container.querySelector('.edge-label-shrinkwrap text') as Element)
    await waitFor(() => expect(container.querySelector('textarea')).not.toBeNull())
    expect(container.querySelector('textPath')).toBeNull()
  })
})
