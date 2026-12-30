import { act, renderHook } from '@testing-library/react'
import type { Edge, Node } from '@xyflow/react'
import { describe, expect, it, vi } from 'vitest'
import { useHistory } from './useHistory'

function setup(): {
  graphRef: { current: { nodes: Node[]; edges: Edge[] } }
  hook: ReturnType<typeof renderHook<ReturnType<typeof useHistory>, unknown>>
  markDirty: ReturnType<typeof vi.fn<() => void>>
} {
  const graphRef = { current: { nodes: [] as Node[], edges: [] as Edge[] } }
  const markDirty = vi.fn<() => void>()
  const hook = renderHook(() =>
    useHistory({ graphRef, setNodes: vi.fn(), setEdges: vi.fn(), markDirty })
  )
  return { graphRef, hook, markDirty }
}

describe('useHistory.pushSnapshot', () => {
  it('takes one step for an edit that is snapshotted twice before the graph changes', () => {
    const { hook } = setup()
    act(() => {
      hook.result.current.pushSnapshot()
      hook.result.current.pushSnapshot()
    })
    expect(hook.result.current.past).toHaveLength(1)
  })

  it('takes a step per edit once the graph has changed in between', () => {
    const { graphRef, hook } = setup()
    act(() => hook.result.current.pushSnapshot())
    graphRef.current = { nodes: [{ id: 'a', position: { x: 0, y: 0 }, data: {} }], edges: [] }
    act(() => hook.result.current.pushSnapshot())
    expect(hook.result.current.past).toHaveLength(2)
  })
})

describe('useHistory undo and redo', () => {
  it('mark the diagram as changed, and do nothing when there is nothing to go to', () => {
    const { hook, markDirty } = setup()
    act(() => hook.result.current.undo())
    act(() => hook.result.current.redo())
    expect(markDirty).not.toHaveBeenCalled()

    act(() => hook.result.current.pushSnapshot())
    markDirty.mockClear()
    act(() => hook.result.current.undo())
    expect(markDirty).toHaveBeenCalledTimes(1)
    act(() => hook.result.current.redo())
    expect(markDirty).toHaveBeenCalledTimes(2)
  })
})
