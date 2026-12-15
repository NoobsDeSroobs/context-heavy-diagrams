import { describe, expect, it } from 'vitest'
import type { Edge, EdgeChange } from '@xyflow/react'
import { keepAutoEnds } from './keepAutoEnds'

const edge = (id: string, sourceHandle?: string | null, targetHandle?: string | null): Edge => ({
  id,
  source: 'a',
  target: 'b',
  sourceHandle,
  targetHandle
})

describe('keepAutoEnds', () => {
  it('keeps an end empty when the stored edge has it empty, and keeps the rest of the update', () => {
    const replaced = { ...edge('e1', 'right', 'left'), data: { style: { labelPosition: 0.7 } } }
    const [change] = keepAutoEnds(
      [{ type: 'replace', id: 'e1', item: replaced }],
      [edge('e1', 'right', null)]
    )
    expect(change).toMatchObject({
      type: 'replace',
      item: { sourceHandle: 'right', targetHandle: null, data: { style: { labelPosition: 0.7 } } }
    })
  })

  it('keeps an undefined end undefined, and both ends empty when both are', () => {
    const [change] = keepAutoEnds(
      [{ type: 'replace', id: 'e1', item: edge('e1', 'right', 'left') }],
      [edge('e1')]
    )
    const item = (change as Extract<EdgeChange, { type: 'replace' }>).item
    expect(item.sourceHandle).toBeUndefined()
    expect(item.targetHandle).toBeUndefined()
  })

  it('leaves a stored end that names a point as the replacement has it', () => {
    const [change] = keepAutoEnds(
      [{ type: 'replace', id: 'e1', item: edge('e1', 'cp-2', 'left') }],
      [edge('e1', 'cp-1', 'left')]
    )
    expect(change).toMatchObject({ item: { sourceHandle: 'cp-2', targetHandle: 'left' } })
  })

  it('passes every other change, and a replace for an edge it does not know, through', () => {
    const changes: EdgeChange[] = [
      { type: 'select', id: 'e1', selected: true },
      { type: 'replace', id: 'gone', item: edge('gone', 'right', 'left') }
    ]
    expect(keepAutoEnds(changes, [edge('e1')])).toEqual(changes)
  })
})
