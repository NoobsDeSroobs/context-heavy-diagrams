import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { diagramSize } from '@shared/canvas/diagramSize'
import SizeSection from './SizeSection'

afterEach(cleanup)

const size = diagramSize(
  [
    { type: 'entity', data: { notes: 'a.md' } },
    { type: 'entity' },
    { type: 'container' },
    { type: 'entity', hidden: true }
  ],
  [{ data: { points: [{ x: 0, y: 0 }] } }]
)

describe('the size of the diagram in Diagnostics', () => {
  it('lists the elements and their parts, leaving out the kinds there are none of', () => {
    render(<SizeSection size={size} drawnWhole />)
    expect(screen.getByText('Elements').nextSibling?.textContent).toBe('4')
    expect(screen.getByText('Entities').nextSibling?.textContent).toBe('2')
    expect(screen.getByText('Containers').nextSibling?.textContent).toBe('1')
    expect(screen.getByText('Edges').nextSibling?.textContent).toBe('1')
    expect(screen.queryByText('Lines')).toBeNull()
    expect(screen.queryByText('Animated edges')).toBeNull()
  })

  it('keeps the list of kinds closed until asked for', () => {
    render(<SizeSection size={size} drawnWhole />)
    const list = screen.getByText('Entities').closest('details')
    expect(list).not.toBeNull()
    expect(list?.open).toBe(false)
    // the total is in the summary, so it shows while the list is closed
    expect(list?.querySelector('summary')?.textContent).toContain('4')
  })

  it('counts what a visibility set hides apart, and shows the weights', () => {
    render(<SizeSection size={size} drawnWhole />)
    expect(screen.getByText('Hidden by a visibility set').nextSibling?.textContent).toBe('1')
    expect(screen.getByText('Edges with bend points').nextSibling?.textContent).toBe('1')
    expect(screen.getByText('With a note').nextSibling?.textContent).toBe('1')
  })

  it('says how the diagram is drawn', () => {
    // In the tooltip of the Elements row, not in the panel.
    const { container, rerender } = render(<SizeSection size={size} drawnWhole />)
    const row = (): string => screen.getByText('Elements').closest('summary')?.title ?? ''
    expect(row()).toContain('Every element is drawn.')
    expect(container.textContent).not.toContain('Every element is drawn.')
    rerender(<SizeSection size={size} drawnWhole={false} />)
    expect(row()).toContain('Only the window is drawn.')
  })

  it('is there for an empty diagram too', () => {
    render(<SizeSection size={diagramSize([], [])} drawnWhole />)
    expect(screen.getByText('Elements').nextSibling?.textContent).toBe('0')
  })
})
