import { useState } from 'react'
import type { Edge, Node } from '@xyflow/react'
import { visibleFilter } from '@shared/visibility/visibility'
import { setIdsOf } from '../visibility/hiding'
import type { DiagramStore } from './diagramStore'
import { changedElements } from './savedState'
import { useEventCallback } from './useEventCallback'

interface Told {
  message: string
  // The hidden sets it is about: the message goes when they are all shown.
  sets: string[]
}

export interface HiddenChange {
  undo: () => void
  redo: () => void
  // Any other way through the history, `did` being what the notice calls it.
  step: (did: 'Undo' | 'Redo', take: () => void) => void
  message: string | null
  dismiss: () => void
}

// Undo, redo and the history panel reach elements that a visibility set hides too, and say so when
// they do. What they bring back hidden is not selected: a hidden element cannot be reached (ADR 0194).
export function useHiddenChange(
  store: DiagramStore,
  hidden: ReadonlySet<string>,
  // The elements whose note steps have changed since it was last asked.
  takeNoted: () => string[]
): HiddenChange {
  const [told, setTold] = useState<Told | null>(null)

  const step = useEventCallback((did: 'Undo' | 'Redo', take: () => void): void => {
    const before = store.get()
    takeNoted()
    take()
    const after = store.get()
    const visible = visibleFilter(after.visibilitySets, hidden)
    const unseen = <T extends Node | Edge>(el: T): boolean => !visible(setIdsOf(el))
    const deselect = <T extends Node | Edge>(list: T[]): T[] =>
      list.some((el) => el.selected && unseen(el))
        ? list.map((el) => (el.selected && unseen(el) ? { ...el, selected: false } : el))
        : list
    store.quietly(() => {
      store.set('nodes', deselect)
      store.set('edges', deselect)
    })

    const noted = new Set(takeNoted())
    const notes = after.nodes.filter((n) => noted.has(n.id))
    const touched = [...changedElements(before, after), ...notes]
    const changed = [...new Map(touched.map((el) => [el.id, el])).values()].filter(unseen)
    if (changed.length === 0) return setTold(null)
    const sets = [...new Set(changed.flatMap((el) => setIdsOf(el) ?? []))].filter((id) =>
      hidden.has(id)
    )
    const names = after.visibilitySets.filter((s) => sets.includes(s.id)).map((s) => s.name)
    const what = changed.length === 1 ? '1 element' : `${changed.length} elements`
    const by = names.length === 1 ? 'the set' : 'the sets'
    setTold({ message: `${did} changed ${what} hidden by ${by} ${names.join(', ')}.`, sets })
  })

  const undo = useEventCallback(() => step('Undo', store.undo))
  const redo = useEventCallback(() => step('Redo', store.redo))
  const dismiss = useEventCallback(() => setTold(null))

  if (told && !told.sets.some((id) => hidden.has(id))) setTold(null)
  return { undo, redo, step, message: told?.message ?? null, dismiss }
}
