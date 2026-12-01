import { describe, expect, it } from 'vitest'
import type { Edge, Node } from '@xyflow/react'
import { tidySelection } from './tidy'

const node = (id: string, x: number, y: number, extra: Partial<Node> = {}): Node => ({
  id,
  type: 'entity',
  position: { x, y },
  width: 100,
  height: 60,
  data: { label: id },
  selected: true,
  ...extra
})
const edge = (
  id: string,
  source: string,
  target: string,
  points?: { x: number; y: number }[]
): Edge => ({
  id,
  source,
  target,
  ...(points ? { data: { points } } : {})
})
const at = (nodes: Node[], id: string): { x: number; y: number } =>
  (nodes.find((n) => n.id === id) as Node).position

describe('tidySelection', () => {
  it('lays the selected elements out in layers that follow their edges, keeping the top-left corner', () => {
    const result = tidySelection(
      [node('a', 300, 200), node('b', 20, 20), node('c', 700, 900)],
      [edge('e1', 'a', 'b'), edge('e2', 'a', 'c')],
      { direction: 'down' }
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const [a, b, c] = ['a', 'b', 'c'].map((id) => at(result.nodes, id))
    expect(a.y).toBeLessThan(b.y)
    expect(b.y).toBe(c.y)
    expect(Math.min(a.x, b.x, c.x)).toBe(20)
    expect(Math.min(a.y, b.y, c.y)).toBe(20)
  })

  it('leaves elements that are not selected, and a line, where they are', () => {
    const lone = node('lone', 900, 900, { selected: false })
    const line = node('ln', 5, 5, { type: 'line' })
    const result = tidySelection(
      [node('a', 0, 0), node('b', 0, 0), lone, line],
      [edge('e', 'a', 'b')],
      { direction: 'right' }
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(at(result.nodes, 'lone')).toEqual({ x: 900, y: 900 })
    expect(at(result.nodes, 'ln')).toEqual({ x: 5, y: 5 })
    expect(at(result.nodes, 'a').x).toBeLessThan(at(result.nodes, 'b').x)
  })

  it('does nothing for fewer than two elements, or for elements at different levels', () => {
    expect(tidySelection([node('a', 0, 0)], [], {})).toEqual({ ok: false, reason: 'too-few' })
    const box = node('box', 0, 0, { selected: false, type: 'container' })
    const inside = node('in', 10, 10, { parentId: 'box' })
    expect(tidySelection([box, inside, node('out', 500, 500)], [], {})).toEqual({
      ok: false,
      reason: 'different-levels'
    })
  })

  it('writes the children of a container relative to it', () => {
    const box = node('box', 400, 300, {
      selected: false,
      type: 'container',
      width: 500,
      height: 400
    })
    const result = tidySelection(
      [box, node('a', 10, 10, { parentId: 'box' }), node('b', 10, 10, { parentId: 'box' })],
      [edge('e', 'a', 'b')],
      { direction: 'down' }
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(at(result.nodes, 'box')).toEqual({ x: 400, y: 300 })
    expect(at(result.nodes, 'a').x).toBe(10)
    expect(at(result.nodes, 'b').y).toBeGreaterThan(at(result.nodes, 'a').y + 60)
  })

  it('drops the manual points of an edge whose ends moved differently, and keeps no stale ones', () => {
    const result = tidySelection(
      [node('a', 0, 0), node('b', 400, 0), node('c', 0, 300)],
      [edge('e1', 'a', 'b', [{ x: 200, y: 200 }]), edge('e2', 'a', 'c')],
      { direction: 'down' }
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.edges.find((e) => e.id === 'e1')?.data?.points).toEqual([])
  })
})
