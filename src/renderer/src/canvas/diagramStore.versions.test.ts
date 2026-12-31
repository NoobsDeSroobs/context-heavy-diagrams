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
    expect(store.versions().list.map((v) => v.fields)).toEqual([null, ['nodes'], ['nodes']])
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

describe('a locked version', () => {
  it('stays when its step is dropped from the history', async () => {
    const { store } = setup()
    store.setLimit(2)
    await renamed(store, 'b')
    store.lock(1)
    await renamed(store, 'c', 'd', 'e')
    expect(listed(store)).toEqual(['c', 'd', 'e'])
    const [kept] = store.versions().locked
    expect(kept.name).toBe('Version 1')
    store.restore(kept.id)
    expect(label(store)).toBe('b')
  })

  it('stays when a change after an undo drops the steps ahead', async () => {
    const { store } = setup()
    await renamed(store, 'b')
    store.lock(1)
    store.undo()
    await renamed(store, 'x')
    expect(listed(store)).toEqual(['a', 'x'])
    store.restore(store.versions().locked[0].id)
    expect(label(store)).toBe('b')
  })

  it('comes back as one step of its own, which undo takes back', async () => {
    const { store } = setup()
    await renamed(store, 'b')
    store.lock(1)
    await renamed(store, 'c')
    const edited = vi.fn()
    store.onEdit(edited)
    const hooks = { undone: vi.fn(), redone: vi.fn() }

    store.restore(store.versions().locked[0].id, hooks)
    expect(edited).toHaveBeenCalledTimes(1)
    expect(listed(store)).toEqual(['a', 'b', 'c', 'b'])
    expect(store.versions().list[3].point).toBe(store.versions().locked[0].point)

    store.undo()
    expect(label(store)).toBe('c')
    expect(hooks.undone).toHaveBeenCalledTimes(1)
    store.redo()
    expect(label(store)).toBe('b')
    expect(hooks.redone).toHaveBeenCalledTimes(1)
  })

  it('takes no step when the diagram is that version already, and keeps redo', async () => {
    const { store } = setup()
    await renamed(store, 'b')
    store.lock(0)
    store.undo()
    store.restore(store.versions().locked[0].id)
    expect(store.history()).toEqual({ canUndo: false, canRedo: true })
  })

  it('stays a step of its own when the same element is adjusted again at once', async () => {
    const { store } = setup()
    await act(() => move(store, 1))
    store.lock(1)
    await act(() => move(store, 2))
    expect(store.versions().list.map((v) => v.state.nodes[0].position.x)).toEqual([0, 1, 2])
  })

  it('is not locked twice, takes a name, and can be let go', async () => {
    const { store } = setup()
    await renamed(store, 'b')
    store.lock(1)
    store.lock(1)
    expect(store.versions().locked).toHaveLength(1)
    const { id } = store.versions().locked[0]
    store.rename(id, '  Before the split  ')
    store.rename(id, '   ')
    expect(store.versions().locked[0].name).toBe('Before the split')
    store.unlock(id)
    expect(store.versions().locked).toEqual([])
  })

  it('follows what a save rewrote, as the steps do', async () => {
    const { store } = setup()
    await renamed(store, 'b')
    store.lock(1)
    store.amend((nodes) => nodes.map((n) => ({ ...n, data: { ...n.data, notes: 'new.md' } })))
    expect(store.versions().locked[0].state.nodes[0].data.notes).toBe('new.md')
  })

  it('is kept through a reload and dropped when another diagram is opened', async () => {
    const { store } = setup()
    store.lock(0)
    const hooks = { undone: vi.fn(), redone: vi.fn() }
    store.replace(() => store.set('nodes', [node('a', 'from disk')]), hooks)
    expect(store.versions().locked).toHaveLength(1)
    expect(listed(store)).toEqual(['a', 'from disk'])
    store.replace(() => store.set('nodes', [node('z')]))
    expect(store.versions().locked).toEqual([])
    expect(listed(store)).toEqual(['z'])
    store.lock(0)
    expect(store.versions().locked[0].name).toBe('Version 1')
  })
})
