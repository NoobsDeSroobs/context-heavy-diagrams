import { describe, expect, it } from 'vitest'
import type { Edge, Node } from '@xyflow/react'
import { UNDO_STEPS } from '@shared/preferences/preferences'
import { BURST_MS, createDiagramStore, type DiagramState, type DiagramStore } from './diagramStore'

const node = (id: string, x = 0, selected = false): Node => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  data: { label: id },
  selected
})

// A store holding two elements, with a clock the test moves.
function setup(): { store: DiagramStore; wait: (ms: number) => void } {
  let now = 0
  const store = createDiagramStore(() => now)
  store.quietly('file', () => store.set('nodes', [node('a'), node('b')]))
  return { store, wait: (ms) => (now += ms) }
}

// What one user action does: it writes, and then the running task ends.
async function act(write: () => void): Promise<void> {
  write()
  await Promise.resolve()
}

const patch = (store: DiagramStore, id: string, change: (n: Node) => Node): void =>
  store.set('nodes', (nodes) => nodes.map((n) => (n.id === id ? change(n) : n)))
const move = (store: DiagramStore, id: string, x: number): void =>
  patch(store, id, (n) => ({ ...n, position: { x, y: 0 } }))
const rename = (store: DiagramStore, id: string, label: string): void =>
  patch(store, id, (n) => ({ ...n, data: { ...n.data, label } }))
const select = (store: DiagramStore, ids: string[]): void =>
  store.set('nodes', (nodes) => nodes.map((n) => ({ ...n, selected: ids.includes(n.id) })))
const xs = (store: DiagramStore): number[] => store.get().nodes.map((n) => n.position.x)
const labels = (store: DiagramStore): unknown[] => store.get().nodes.map((n) => n.data.label)

function steps(store: DiagramStore): number {
  let count = 0
  while (store.history().canUndo) {
    store.undo()
    count++
  }
  for (let i = 0; i < count; i++) store.redo()
  return count
}

describe('what makes a step', () => {
  it('takes one step for everything one action wrote, across fields', async () => {
    const { store } = setup()
    await act(() => {
      rename(store, 'a', 'A')
      store.set('requiredTags', [{ key: 'Team' } as never])
      move(store, 'b', 5)
    })
    expect(steps(store)).toBe(1)
    store.undo()
    expect(labels(store)).toEqual(['a', 'b'])
    expect(store.get().requiredTags).toEqual([])
    store.redo()
    expect(labels(store)).toEqual(['A', 'b'])
    expect(store.get().requiredTags).toHaveLength(1)
  })

  it('takes none for selecting, measuring or writing the same again, and keeps redo', async () => {
    const { store } = setup()
    await act(() => rename(store, 'a', 'A'))
    store.undo()
    const left = store.revision()
    await act(() => select(store, ['a']))
    await act(() => patch(store, 'a', (n) => ({ ...n, measured: { width: 1, height: 1 } })))
    await act(() => rename(store, 'a', 'a'))
    await act(() => store.set('legend', []))
    expect(store.revision()).toBe(left)
    expect(store.history()).toEqual({ canUndo: false, canRedo: true })
  })

  it('takes none for a change that is taken back within one gesture, and keeps redo', async () => {
    const { store } = setup()
    await act(() => rename(store, 'a', 'A'))
    store.undo()
    store.begin()
    await act(() => move(store, 'b', 9))
    await act(() => move(store, 'b', 0))
    await act(() => store.end())
    expect(store.history()).toEqual({ canUndo: false, canRedo: true })
  })

  it('takes one step for a gesture, however many writes it has', async () => {
    const { store } = setup()
    store.begin()
    for (let x = 1; x <= 5; x++) await act(() => move(store, 'a', x))
    expect(store.history().canUndo).toBe(true)
    await act(() => store.end())
    expect(steps(store)).toBe(1)
    store.undo()
    expect(xs(store)).toEqual([0, 0])
  })

  it('leaves quiet writes out of the history, and keeps them across an undo', async () => {
    const { store } = setup()
    await act(() => store.set('legend', [{ id: 'l' } as never]))
    store.quietly('file', () => rename(store, 'a', 'saved under a new name'))
    store.undo()
    expect(store.get().legend).toEqual([])
    expect(labels(store)).toEqual(['saved under a new name', 'b'])
  })

  it(`keeps ${UNDO_STEPS.default} steps until told another number`, async () => {
    const { store } = setup()
    for (let i = 0; i < UNDO_STEPS.default + 3; i++) {
      await act(() => rename(store, 'a', `${i}`))
    }
    expect(steps(store)).toBe(UNDO_STEPS.default)
  })

  it('takes a lower number from the next step on, so that typing one drops nothing', async () => {
    const { store } = setup()
    for (let i = 0; i < 5; i++) await act(() => rename(store, 'a', `${i}`))
    store.setLimit(2)
    expect(steps(store)).toBe(5)
    await act(() => rename(store, 'a', 'next'))
    expect(steps(store)).toBe(2)
  })
})

describe('adjusting the same elements again', () => {
  it('goes on with the last step until the elements are left alone for long enough', async () => {
    const { store, wait } = setup()
    for (let x = 1; x <= 4; x++) {
      await act(() => move(store, 'a', x))
      wait(BURST_MS - 1)
    }
    expect(steps(store)).toBe(1)
    wait(BURST_MS)
    await act(() => move(store, 'a', 9))
    expect(steps(store)).toBe(2)
  })

  it('is a new step for another element, and again on returning to the first', async () => {
    const { store } = setup()
    await act(() => move(store, 'a', 1))
    await act(() => move(store, 'b', 1))
    await act(() => move(store, 'a', 2))
    expect(steps(store)).toBe(3)
  })

  it('is a new step for another kind of change, and after another selection', async () => {
    const { store } = setup()
    await act(() => select(store, ['a']))
    await act(() => move(store, 'a', 1))
    await act(() => patch(store, 'a', (n) => ({ ...n, data: { ...n.data, style: { fill: 'r' } } })))
    expect(steps(store)).toBe(2)
    await act(() => select(store, ['b']))
    await act(() => select(store, ['a']))
    await act(() => patch(store, 'a', (n) => ({ ...n, data: { ...n.data, style: { fill: 'g' } } })))
    expect(steps(store)).toBe(3)
  })

  it('never joins two changes of what an element says', async () => {
    const { store } = setup()
    await act(() => rename(store, 'a', 'one'))
    await act(() => rename(store, 'a', 'two'))
    expect(steps(store)).toBe(2)
  })

  it('leaves no step when it ends where it began', async () => {
    const { store } = setup()
    await act(() => move(store, 'a', 1))
    await act(() => move(store, 'a', 0))
    expect(store.history()).toEqual({ canUndo: false, canRedo: false })
  })
})

describe('what an undo brings back', () => {
  it('selects what was selected when the step was made', async () => {
    const { store } = setup()
    await act(() => select(store, ['b']))
    await act(() => store.set('nodes', (nodes) => nodes.filter((n) => n.id !== 'b')))
    store.undo()
    expect(store.get().nodes.map((n) => n.selected)).toEqual([false, true])
  })

  it('takes the selection as it was before the action, when the action changed it too', async () => {
    const { store } = setup()
    await act(() => select(store, ['a']))
    await act(() => {
      select(store, [])
      store.set('nodes', (nodes) => [...nodes, node('c', 0, true)])
    })
    store.undo()
    expect(store.get().nodes.map((n) => n.selected)).toEqual([true, false])
  })

  it('always gives a new list of edges with the elements, so that it is not taken for a move', async () => {
    const { store } = setup()
    const edges: Edge[] = [{ id: 'e', source: 'a', target: 'b', data: {} }]
    store.quietly('file', () => store.set('edges', edges))
    await act(() => move(store, 'a', 3))
    store.undo()
    expect(store.get().edges).not.toBe(edges)
    expect(store.get().edges).toEqual(edges)
  })
})

describe('a field being edited', () => {
  it('is one step until it is left', async () => {
    const { store } = setup()
    store.hold(() => true)
    for (const label of ['T', 'Te', 'Tea']) await act(() => rename(store, 'a', label))
    await act(() => store.release())
    expect(steps(store)).toBe(1)
  })

  it('is over once it is gone without saying so', async () => {
    const { store } = setup()
    let there = true
    store.hold(() => there)
    await act(() => rename(store, 'a', 'A'))
    there = false
    await act(() => rename(store, 'b', 'B'))
    expect(steps(store)).toBe(2)
  })

  it('gives way to a gesture started while it is still focused', async () => {
    const { store } = setup()
    store.hold(() => true)
    await act(() => rename(store, 'a', 'A'))
    store.begin()
    await act(() => move(store, 'a', 4))
    await act(() => store.end())
    expect(steps(store)).toBe(2)
  })

  it('goes on with its step when the same field is held again', async () => {
    const { store } = setup()
    store.hold(() => true)
    await act(() => rename(store, 'a', 'T'))
    store.hold(() => true)
    await act(() => rename(store, 'a', 'Te'))
    await act(() => store.release())
    expect(steps(store)).toBe(1)
  })
})

describe('what leaves the file behind', () => {
  const matrix = (hidden: string[]): DiagramState['security'] => ({
    threats: [{ id: 't', name: 'Theft' }],
    matrixEntityIds: ['a'],
    hiddenThreatIds: hidden
  })

  it('is not an undo or a redo that arrives at what the file holds', async () => {
    const { store } = setup()
    store.saved()
    await act(() => rename(store, 'a', 'A'))
    store.undo()
    expect(store.unsaved()).toBe(false)
    store.redo()
    expect(store.unsaved()).toBe(true)
    store.saved()
    store.written()
    store.undo()
    expect(store.unsaved()).toBe(true)
    store.redo()
    expect(store.unsaved()).toBe(false)
  })

  it('stays, back at the saved version, when something with no step came after the save', async () => {
    const { store } = setup()
    store.saved()
    store.quietly('follows', () => move(store, 'a', 5))
    await act(() => rename(store, 'a', 'A'))
    store.undo()
    expect(store.unsaved()).toBe(true)
  })

  it('stays when opening repaired the diagram, whatever is undone', async () => {
    const { store } = setup()
    store.replace(() => store.differs())
    store.saved()
    await act(() => rename(store, 'a', 'A'))
    store.undo()
    expect(store.unsaved()).toBe(true)
  })

  it('is an edit, and an undo or a redo of one', async () => {
    const { store } = setup()
    expect(store.unsaved()).toBe(false)
    await act(() => rename(store, 'a', 'A'))
    expect(store.unsaved()).toBe(true)
    for (const walk of [store.undo, store.redo]) {
      store.written()
      walk()
      expect(store.unsaved()).toBe(true)
    }
  })

  it('is not selecting, nor a write that is another way of looking', async () => {
    const { store } = setup()
    await act(() => select(store, ['a']))
    store.quietly('view', () => rename(store, 'a', 'shown otherwise'))
    expect(store.unsaved()).toBe(false)
  })

  it('is what follows from a change, which is no step', () => {
    const { store } = setup()
    store.quietly('follows', () => move(store, 'a', 5))
    expect(store.unsaved()).toBe(true)
    expect(store.history().canUndo).toBe(false)
  })

  it('is what the matrix hides, which is no step', async () => {
    const { store } = setup()
    store.quietly('file', () => store.set('security', matrix([])))
    await act(() => store.set('security', matrix(['t'])))
    expect(store.unsaved()).toBe(true)
    expect(store.history().canUndo).toBe(false)
  })

  it('is nothing when a diagram is opened, unless the file is known to differ', async () => {
    const { store } = setup()
    await act(() => rename(store, 'a', 'A'))
    store.replace(() => store.set('nodes', [node('c')]))
    expect(store.unsaved()).toBe(false)
    store.replace(() => {
      store.set('nodes', [node('d')])
      store.differs()
    })
    expect(store.unsaved()).toBe(true)
  })
})
