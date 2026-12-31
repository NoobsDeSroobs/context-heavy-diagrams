import { useEffect, useState } from 'react'
import type { Edge, Node } from '@xyflow/react'
import { visibleFilter } from '@shared/visibility/visibility'
import { setIdsOf } from '../visibility/hiding'
import { fieldWords } from '../history/describeVersion'
import type { DiagramState, DiagramStore } from './diagramStore'
import { changedElements, changedFields } from './savedState'
import { stepShow, type StepShow } from './stepShow'
import { useEventCallback } from './useEventCallback'

interface Told {
  message: string
  // The hidden sets it is about: the message goes when they are all shown. Null for one that only
  // names what changed, which goes by itself.
  sets: string[] | null
}

const PASSING_MS = 4000
// The settings of the diagram whose change can be seen on the canvas.
const DRAWN_FIELDS = new Set<keyof DiagramState>([
  'fontFamily',
  'edgeLabelBackground',
  'activeEdgeDirectionSetId'
])

export interface UndoRedo {
  undo: () => void
  redo: () => void
  // Any other way through the history, `did` being what the notice calls it.
  step: (did: 'Undo' | 'Redo', take: () => void) => void
  message: string | null
  dismiss: () => void
}

// Undo, redo and the history panel, showing what they did: the view goes to it, what looks the
// same is flashed, and a setting of the diagram is named. They reach elements that a visibility set
// hides too, and say so; what they bring back hidden is not selected, as a hidden element cannot be
// reached (ADR 0194).
export function useUndoRedo(
  store: DiagramStore,
  hidden: ReadonlySet<string>,
  // The elements whose note steps have changed since it was last asked.
  takeNoted: () => string[],
  show: (what: StepShow) => void,
  painted: (item: Node | Edge) => readonly string[]
): UndoRedo {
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
    show(stepShow(before, after, noted, unseen, painted))
    const notes = after.nodes.filter((n) => noted.has(n.id))
    const touched = [...changedElements(before, after), ...notes]
    const changed = [...new Map(touched.map((el) => [el.id, el])).values()].filter(unseen)
    if (touched.length === 0) {
      const settings = changedFields(before, after).filter(
        (key) => key !== 'nodes' && key !== 'edges' && !DRAWN_FIELDS.has(key)
      )
      const named = settings.length > 0
      return setTold(
        named ? { message: `${did} changed ${fieldWords(settings)}.`, sets: null } : null
      )
    }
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

  if (told?.sets && !told.sets.some((id) => hidden.has(id))) setTold(null)
  useEffect(() => {
    if (!told || told.sets) return
    const timer = setTimeout(() => setTold(null), PASSING_MS)
    return () => clearTimeout(timer)
  }, [told])
  return { undo, redo, step, message: told?.message ?? null, dismiss }
}
