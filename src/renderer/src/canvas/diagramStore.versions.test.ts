import { describe, expect, it, vi } from 'vitest'
import type { Node } from '@xyflow/react'
import { createDiagramStore, type DiagramStore } from './diagramStore'

const node = (id: string, label = id): Node => ({
  id,
  type: 'entity',
  position: { x: 0, y: 0 },
  data: { label }
})

function setup(): { store: DiagramStore; wait: (ms: number) => void } {
  let now = 1000
  const store = createDiagramStore(() => now)
  store.quietly(() => store.set('nodes', [node('a')]))
  return { store, wait: (ms) => (now += ms) }
}

async function act(write: () => void): Promise<void> {
  write()
  await Promise.resolve()
}

const rename = (store: DiagramStore, label: string): void =>
  store.set('nodes', (nodes) => nodes.map((n) => ({ ...n, data: { ...n.data, label } })))
const move = (store: DiagramStore, x: number): void =>
  store.set('nodes', (nodes) => nodes.map((n) => ({ ...n, position: { x, y: 0 } })))
const label = (store: DiagramStore): unknown => store.get().nodes[0].data.label
const listed = (store: DiagramStore): unknown[] =>
  store.versions().list.map((v) => v.state.nodes[0].data.label)

async function renamed(store: DiagramStore, ...names: string[]): Promise<void> {
  for (const name of names) await act(() => rename(store, name))
}

describe('the versions of a diagram', () => {
  it('lists them oldest first, with the place of the diagram among them', async () => {
    const { store } = setup()
    await renamed(store, 'b', 'c')
    expect(listed(store)).toEqual(['a', 'b', 'c'])
    expect(store.versions().current).toBe(2)
    store.undo()
    expect(listed(store)).toEqual(['a', 'b', 'c'])
    expect(store.versions().current).toBe(1)
    const fields = store.versions().list.map((v) => v.made?.fields ?? null)
    expect(fields).toEqual([null, ['nodes'], ['nodes']])
  })

  it('answers with the same object until something changes', async () => {
    const { store } = setup()
    const before = store.versions()
    expect(store.versions()).toBe(before)
    await renamed(store, 'b')
    expect(store.versions()).not.toBe(before)
  })

  it('goes to any of them, both ways', async () => {
    const { store } = setup()
    await renamed(store, 'b', 'c', 'd')
    store.goTo(1)
    expect(label(store)).toBe('b')
    store.goTo(3)
    expect(label(store)).toBe('d')
    store.goTo(0)
    expect(label(store)).toBe('a')
    expect(store.history()).toEqual({ canUndo: false, canRedo: true })
  })

  it('keeps each version its own identity through undo and redo', async () => {
    const { store } = setup()
    await renamed(store, 'b', 'c')
    const points = store.versions().list.map((v) => v.point)
    store.goTo(0)
    store.goTo(2)
    expect(store.versions().list.map((v) => v.point)).toEqual(points)
    expect(new Set(points).size).toBe(3)
  })
})

const pin = (store: DiagramStore, index: number): void =>
  store.pin(store.versions().list[index].point, true)

describe('a pinned version', () => {
  it('is not dropped as too old, and does not count towards the limit', async () => {
    const { store } = setup()
    store.setLimit(2)
    await renamed(store, 'b')
    pin(store, 1)
    await renamed(store, 'c', 'd', 'e', 'f')
    expect(listed(store)).toEqual(['b', 'd', 'e', 'f'])
    expect(store.versions().list.map((v) => v.pinned)).toEqual([true, false, false, false])
  })

  it('is what undo comes to after the oldest step above the dropped ones', async () => {
    const { store } = setup()
    store.setLimit(2)
    await renamed(store, 'b')
    pin(store, 1)
    await renamed(store, 'c', 'd', 'e', 'f')
    store.undo()
    store.undo()
    expect(label(store)).toBe('d')
    store.undo()
    expect(label(store)).toBe('b')
    store.redo()
    expect(label(store)).toBe('d')
  })

  it('takes back everything the dropped steps changed, and tells each of them', async () => {
    const { store } = setup()
    store.setLimit(1)
    await renamed(store, 'b')
    pin(store, 1)
    const said: string[] = []
    const hooks = (of: string): { undone: () => void; redone: () => void } => ({
      undone: () => said.push(`${of} undone`),
      redone: () => said.push(`${of} redone`)
    })
    store.record(() => rename(store, 'c'), hooks('first'))
    store.record(() => store.set('fontFamily', 'serif'), hooks('second'))
    await renamed(store, 'd', 'e')
    expect(listed(store)).toEqual(['b', 'd', 'e'])

    store.goTo(0)
    expect(label(store)).toBe('b')
    expect(store.get().fontFamily).toBeUndefined()
    store.goTo(1)
    expect(label(store)).toBe('d')
    expect(store.get().fontFamily).toBe('serif')
    expect(said).toEqual(['second undone', 'first undone', 'first redone', 'second redone'])
  })

  it('keeps how it was made when the version before it is dropped', async () => {
    const { store } = setup()
    store.setLimit(1)
    await renamed(store, 'b')
    pin(store, 1)
    await renamed(store, 'c', 'd')
    const [kept] = store.versions().list
    expect(listed(store)).toEqual(['b', 'c', 'd'])
    expect(kept.made?.from.nodes[0].data.label).toBe('a')
  })

  it('goes with the steps ahead when a change is made before it', async () => {
    const { store } = setup()
    await renamed(store, 'b', 'c')
    pin(store, 2)
    store.goTo(1)
    await renamed(store, 'x')
    expect(listed(store)).toEqual(['a', 'b', 'x'])
    expect(store.versions().list.some((v) => v.pinned)).toBe(false)
  })

  it('stays a step of its own when the same element is adjusted again at once', async () => {
    const { store } = setup()
    await act(() => move(store, 1))
    pin(store, 1)
    await act(() => move(store, 2))
    expect(store.versions().list.map((v) => v.state.nodes[0].position.x)).toEqual([0, 1, 2])
  })

  it('ages out like any other once the pin is taken off', async () => {
    const { store } = setup()
    store.setLimit(2)
    await renamed(store, 'b')
    pin(store, 1)
    await renamed(store, 'c', 'd', 'e')
    store.pin(store.versions().list[0].point, false)
    await renamed(store, 'f')
    expect(listed(store)).toEqual(['d', 'e', 'f'])
  })

  it('follows what a save rewrote, also in what it was made from', async () => {
    const { store } = setup()
    await renamed(store, 'b', 'c')
    pin(store, 1)
    store.amend((nodes) => nodes.map((n) => ({ ...n, data: { ...n.data, notes: 'new.md' } })))
    const [, kept] = store.versions().list
    expect(kept.state.nodes[0].data.notes).toBe('new.md')
    expect(kept.made?.from.nodes[0].data.notes).toBe('new.md')
  })

  it('is forgotten when another diagram is opened', async () => {
    const { store } = setup()
    store.pin(store.versions().list[0].point, true)
    const hooks = { undone: vi.fn(), redone: vi.fn() }
    store.replace(() => store.set('nodes', [node('a', 'from disk')]), hooks)
    expect(store.versions().list.map((v) => v.pinned)).toEqual([true, false])
    store.replace(() => store.set('nodes', [node('z')]))
    expect(store.versions().list.map((v) => v.pinned)).toEqual([false])
  })
})

describe('the step of a note', () => {
  const hooks = (): { undone: () => void; redone: () => void } => ({
    undone: vi.fn(),
    redone: vi.fn()
  })

  it('changes nothing in the diagram, and calls its hooks both ways', () => {
    const { store } = setup()
    const edited = vi.fn()
    store.onEdit(edited)
    const own = hooks()
    store.aside({ nodeId: 'a', reloaded: false, before: '', after: 'x' }, own)
    expect(store.versions().list[1].made?.note).toEqual({
      nodeId: 'a',
      reloaded: false,
      before: '',
      after: 'x'
    })
    const before = store.get()
    store.undo()
    store.redo()
    expect(store.get()).toEqual(before)
    expect(own.undone).toHaveBeenCalledOnce()
    expect(own.redone).toHaveBeenCalledOnce()
    expect(edited).not.toHaveBeenCalled()
  })

  it('removes what was ahead, as any change does', async () => {
    const { store } = setup()
    await renamed(store, 'b')
    store.undo()
    store.aside({ nodeId: 'a', reloaded: false, before: '', after: 'x' }, hooks())
    expect(store.history()).toEqual({ canUndo: true, canRedo: false })
  })

  it('can be taken back, which gives redo back', async () => {
    const { store } = setup()
    await renamed(store, 'b')
    store.undo()
    const drop = store.aside({ nodeId: 'a', reloaded: false, before: '', after: 'x' }, hooks())
    drop()
    expect(store.history()).toEqual({ canUndo: false, canRedo: true })
  })

  it('stays when the history has moved on', async () => {
    const { store } = setup()
    const drop = store.aside({ nodeId: 'a', reloaded: false, before: '', after: 'x' }, hooks())
    await renamed(store, 'b')
    drop()
    expect(store.versions().list).toHaveLength(3)
  })

  it('keeps its own hooks when a recorded write changes nothing after it', () => {
    const { store } = setup()
    const own = hooks()
    const other = hooks()
    store.aside({ nodeId: 'a', reloaded: false, before: '', after: 'x' }, own)
    store.record(() => {}, other)
    store.undo()
    expect(own.undone).toHaveBeenCalledOnce()
    expect(other.undone).not.toHaveBeenCalled()
  })

  it('is still undone once the step is dropped under a pinned one', () => {
    const { store } = setup()
    store.setLimit(1)
    const [first, second, third] = [hooks(), hooks(), hooks()]
    pin(store, 0)
    store.aside({ nodeId: 'a', reloaded: false, before: '', after: 'x' }, first)
    store.aside({ nodeId: 'a', reloaded: false, before: '', after: 'x' }, second)
    store.aside({ nodeId: 'a', reloaded: false, before: '', after: 'x' }, third)
    store.undo()
    store.undo()
    expect(third.undone).toHaveBeenCalledOnce()
    expect(second.undone).toHaveBeenCalledOnce()
    expect(first.undone).toHaveBeenCalledOnce()
  })
})

describe('the way from a version to the present', () => {
  const step = (nodeId: string): Parameters<DiagramStore['aside']>[0] => ({
    nodeId,
    reloaded: false,
    before: '',
    after: nodeId
  })
  const none = { undone: () => {}, redone: () => {} }
  const point = (store: DiagramStore, index: number): number => store.versions().list[index].point

  it('starts at the version asked for, with every version up to the present', async () => {
    const { store } = setup()
    await renamed(store, 'b', 'c')
    const found = store.toPresent(point(store, 0))
    expect(found?.path.map((s) => s.nodes[0].data.label)).toEqual(['a', 'b', 'c'])
    expect(found?.base).toBe(found?.path[0])
    // Nothing is walked to get it.
    expect(label(store)).toBe('c')
  })

  it('goes the other way to a version ahead of the present, note text included', async () => {
    const { store } = setup()
    await renamed(store, 'b', 'c')
    store.aside(step('one'), none)
    store.undo()
    store.undo()
    const found = store.toPresent(point(store, 3))
    expect(found?.path.map((s) => s.nodes[0].data.label)).toEqual(['c', 'c', 'b'])
    expect(found?.notes).toEqual([{ ...step('one'), before: 'one', after: '' }])
  })

  it('has the note steps in between, oldest first', async () => {
    const { store } = setup()
    store.aside(step('one'), none)
    await renamed(store, 'b')
    store.aside(step('two'), none)
    store.aside(step('three'), none)
    const notes = store.toPresent(point(store, 1))?.notes
    expect(notes?.map((n) => n.nodeId)).toEqual(['two', 'three'])
  })

  it('keeps the note steps dropped beside a pinned version', () => {
    const { store } = setup()
    store.setLimit(1)
    pin(store, 0)
    store.aside(step('one'), none)
    store.aside(step('two'), none)
    store.aside(step('three'), none)
    const notes = store.toPresent(point(store, 0))?.notes
    expect(notes?.map((n) => n.nodeId)).toEqual(['one', 'two', 'three'])
  })

  it('answers nothing for a version that is gone', async () => {
    const { store } = setup()
    await renamed(store, 'b')
    expect(store.toPresent(99)).toBeNull()
  })
})

describe('saved versions', () => {
  const marks = (store: DiagramStore): unknown[] => store.versions().list.map((v) => v.saved)

  it('tells the last save from the earlier ones', async () => {
    const { store } = setup()
    store.saved()
    await act(() => rename(store, 'b'))
    store.saved(store.settle())
    await act(() => rename(store, 'c'))
    expect(marks(store)).toEqual(['earlier', 'last', null])
    store.undo()
    expect(marks(store)).toEqual(['earlier', 'last', null])
  })

  it('keeps a saved version apart from a burst that goes on', async () => {
    const { store } = setup()
    await act(() => move(store, 10))
    store.saved(store.settle())
    await act(() => move(store, 20))
    expect(marks(store)).toEqual([null, 'last', null])
  })

  it('goes with the history', () => {
    const { store } = setup()
    store.saved()
    store.clearHistory()
    expect(marks(store)).toEqual([null])
  })
})
