import { describe, expect, it } from 'vitest'
import type { Edge, Node } from '@xyflow/react'
import { tidyRefusal, tidySelection } from './tidy'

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

  // The Immich context diagram of the examples: a title and two notes that no edge joins, two people,
  // the system, and six external systems, drawn from left to right.
  it('leaves titles and notes alone, runs the way the edges run, and gives each edge a connection point of its own', () => {
    const wide = { width: 900 }
    const nodes = [
      node('title', 0, -170, { ...wide, height: 40, type: 'text' }),
      node('about', 0, -125, { ...wide, height: 60, type: 'text' }),
      node('tip', 0, 790, { ...wide, height: 60, type: 'text' }),
      node('user', 0, 160, { width: 150, height: 80 }),
      node('admin', 0, 420, { width: 150, height: 80 }),
      node('immich', 450, 270, { width: 260, height: 140 }),
      ...['oidc', 'mail', 'libs', 'hub', 'tiles', 'version'].map((id, i) =>
        node(id, 1060, i * 130, { width: 190, height: 80 })
      )
    ]
    const edges = [
      { ...edge('e1', 'user', 'immich'), sourceHandle: 'right', targetHandle: 'left' },
      { ...edge('e2', 'admin', 'immich'), sourceHandle: 'right', targetHandle: 'l2' },
      ...['oidc', 'mail', 'libs', 'hub', 'tiles', 'version'].map((id) => ({
        ...edge(`x-${id}`, 'immich', id),
        sourceHandle: 'r3',
        targetHandle: 'left',
        data: { label: 'sends mail through' }
      }))
    ]
    const result = tidySelection(nodes, edges, {})
    expect(result.ok).toBe(true)
    if (!result.ok) return
    for (const id of ['title', 'about', 'tip']) {
      expect(at(result.nodes, id)).toEqual(at(nodes, id))
    }
    // Left to right: the people, then the system, then the externals, in the order they stood in.
    const x = (id: string): number => at(result.nodes, id).x
    const y = (id: string): number => at(result.nodes, id).y
    expect(x('user')).toBeLessThan(x('immich'))
    // The first and the last of the six keep the system's own column, above and below it; the others
    // stand to its right, in the order they stood in.
    expect(x('oidc') + 95).toBe(x('immich') + 130)
    expect(x('version') + 95).toBe(x('immich') + 130)
    expect(y('oidc')).toBeLessThan(y('immich'))
    expect(y('version')).toBeGreaterThan(y('immich'))
    for (const id of ['mail', 'libs', 'hub', 'tiles']) {
      expect(x(id)).toBeGreaterThan(x('immich') + 260 + 100)
    }
    expect(['mail', 'libs', 'hub', 'tiles'].map(y)).toEqual(
      ['mail', 'libs', 'hub', 'tiles'].map(y).sort((a, b) => a - b)
    )
    // The set stays where it was, and nothing overlaps.
    expect(Math.min(...['user', 'admin', 'immich', 'oidc'].map(x))).toBe(0)
    // Six edges leave the system, each by a point of its own.
    const out = result.edges.filter((e) => e.source === 'immich')
    expect(new Set(out.map((e) => e.sourceHandle)).size).toBe(6)
    const immich = result.nodes.find((n) => n.id === 'immich') as Node
    const rights = (immich.data.connectionPoints as { side: string }[]).filter(
      (p) => p.side === 'right'
    )
    // The ones above and below leave by the top and the bottom, as a person would draw them.
    expect(rights.length).toBeGreaterThanOrEqual(3)
    expect(out.every((e) => typeof e.targetHandle === 'string')).toBe(true)
  })

  it('does nothing when no edge joins the selected elements', () => {
    expect(tidySelection([node('a', 0, 0), node('b', 0, 0)], [], {})).toEqual({
      ok: false,
      reason: 'no-edges'
    })
  })

  // The components diagram of the examples, selected with Select all: a container with elements and an
  // edge inside it, clients to its left and external systems to its right, all joined by edges that
  // end on the elements inside the container.
  it('takes a selected container as one block with what is inside it, and an edge to an inner element as an edge to the container', () => {
    const nodes = [
      node('title', 0, -170, { type: 'text', width: 900, height: 40 }),
      node('c1', 0, 110),
      node('c2', 0, 230),
      node('srv', 330, 0, { type: 'container', width: 700, height: 500 }),
      node('x', 20, 50, { parentId: 'srv' }),
      node('y', 20, 250, { parentId: 'srv' }),
      node('ext1', 1400, 160),
      node('ext2', 1400, 300)
    ]
    const edges = [
      edge('e1', 'c1', 'x'),
      edge('e2', 'c2', 'x'),
      { ...edge('inner', 'x', 'y'), sourceHandle: 'bottom', targetHandle: 'top' },
      { ...edge('o1', 'y', 'ext1'), sourceHandle: 'right', targetHandle: 'left' },
      edge('o2', 'y', 'ext2')
    ]
    const result = tidySelection(nodes, edges, {})
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(at(result.nodes, 'title')).toEqual({ x: 0, y: -170 })
    // The children keep their place inside the container.
    expect(at(result.nodes, 'x')).toEqual({ x: 20, y: 50 })
    expect(at(result.nodes, 'y')).toEqual({ x: 20, y: 250 })
    expect(at(result.nodes, 'c1').x + 100).toBeLessThan(at(result.nodes, 'srv').x)
    expect(at(result.nodes, 'srv').x + 700).toBeLessThan(at(result.nodes, 'ext1').x)
    const edgeOf = (id: string): Edge => result.edges.find((e) => e.id === id) as Edge
    // An edge inside the container did not change shape; the ones across it are put on points that face.
    expect(edgeOf('inner').sourceHandle).toBe('bottom')
    expect(edgeOf('o1').sourceHandle).toBeTruthy()
    expect(edgeOf('o1').sourceHandle).not.toBe(edgeOf('o2').sourceHandle)
    expect(edgeOf('e1').targetHandle).toBeTruthy()
  })

  it('says why it cannot tidy', () => {
    for (const reason of ['too-few', 'different-levels', 'no-edges'] as const) {
      expect(tidyRefusal(reason).length).toBeGreaterThan(20)
    }
  })
})
