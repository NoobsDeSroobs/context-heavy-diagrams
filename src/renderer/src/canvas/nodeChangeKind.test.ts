import { describe, expect, it } from 'vitest'
import type { NodeChange } from '@xyflow/react'
import { classifyNodeChanges } from './nodeChangeKind'

const dims = (resizing?: boolean): NodeChange => ({
  type: 'dimensions',
  id: 'a',
  dimensions: { width: 100, height: 40 },
  resizing
})

const nothing = { starting: false, ending: false }

describe('classifyNodeChanges', () => {
  it('does not count React Flow measuring a node as a gesture', () => {
    expect(classifyNodeChanges([dims()])).toEqual(nothing)
  })

  it('treats a dragged resize as one gesture', () => {
    expect(classifyNodeChanges([dims(true)]).starting).toBe(true)
    expect(classifyNodeChanges([dims(false)]).ending).toBe(true)
  })

  it('treats a drag as one gesture', () => {
    const drag = (dragging: boolean): NodeChange => ({
      type: 'position',
      id: 'a',
      position: { x: 5, y: 5 },
      dragging
    })
    expect(classifyNodeChanges([drag(true)]).starting).toBe(true)
    expect(classifyNodeChanges([drag(false)]).ending).toBe(true)
  })

  it('ignores selection changes', () => {
    expect(classifyNodeChanges([{ type: 'select', id: 'a', selected: true }])).toEqual(nothing)
  })
})
