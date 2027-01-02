import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { LayoutIssue } from '@shared/layout/layoutIssues'
import LayoutSection from './LayoutSection'

const crossing = (n: number): LayoutIssue => ({
  kind: 'edge-crossing',
  message: `the edge from A${n} to B and the edge from C to D cross`,
  ids: [`e${n}`, 'f']
})

describe('LayoutSection', () => {
  it('shows nothing when there is no problem', () => {
    const { container } = render(<LayoutSection issues={[]} onReveal={() => {}} />)
    expect(container.childElementCount).toBe(0)
  })

  it('groups by kind, and finds the elements of a row on a click', () => {
    const onReveal = vi.fn()
    const overlap: LayoutIssue = {
      kind: 'overlap',
      message: '"A" and "B" overlap',
      ids: ['a', 'b']
    }
    render(<LayoutSection issues={[crossing(1), overlap]} onReveal={onReveal} />)
    expect(screen.getByText('Layout (2)')).toBeTruthy()
    expect(screen.getByText('Overlapping elements (1)')).toBeTruthy()
    expect(screen.getByText('Crossing edges (1)')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /The edge from A1 to B/ }))
    expect(onReveal).toHaveBeenCalledWith(['e1', 'f'])
  })

  it('folds a kind with many, and lists no more than fifty of it', () => {
    const many = Array.from({ length: 60 }, (_, n) => crossing(n))
    const { container } = render(<LayoutSection issues={many} onReveal={() => {}} />)
    expect(container.querySelector('details')?.open).toBe(false)
    expect(container.querySelectorAll('li')).toHaveLength(50)
    expect(screen.getByText('And 10 more.')).toBeTruthy()
  })
})
