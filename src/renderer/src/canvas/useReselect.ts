import { useCallback, useEffect, useRef, useState } from 'react'
import type { DiagramState, DiagramStore } from './diagramStore'

const selectedIds = ({ nodes, edges }: DiagramState): string[] =>
  [...nodes, ...edges].filter((item) => item.selected).map((item) => item.id)

export interface Reselect {
  canReselect: boolean
  reselect: () => void
}

// Selection is not undone, so a misclick that loses a large one has its own way back: what was
// selected before the last change of it. A change counts once the mouse button or the key is let
// go, so that a box being dragged is one change and not one for every element it takes in.
export function useReselect(
  store: DiagramStore,
  canSelect: (item: DiagramState['nodes'][number] | DiagramState['edges'][number]) => boolean
): Reselect {
  const settled = useRef<string[]>([])
  const [previous, setPrevious] = useState<string[]>([])

  useEffect(() => {
    const settle = (): void => {
      const now = selectedIds(store.get())
      const was = settled.current
      if (now.length === was.length && now.every((id, i) => id === was[i])) return
      settled.current = now
      // Losing everything and then picking one element still leaves the large selection to go back
      // to.
      if (was.length > 0) setPrevious(was)
    }
    const settleLater = (): void => void setTimeout(settle)
    const before = ['pointerdown', 'keydown'] as const
    const after = ['pointerup', 'keyup'] as const
    for (const type of before) window.addEventListener(type, settle, true)
    for (const type of after) window.addEventListener(type, settleLater, true)
    return () => {
      for (const type of before) window.removeEventListener(type, settle, true)
      for (const type of after) window.removeEventListener(type, settleLater, true)
    }
  }, [store])

  const reselect = useCallback(() => {
    const wanted = new Set(previous)
    const { nodes, edges } = store.get()
    // Nothing of it is left: keep what is selected.
    if (![...nodes, ...edges].some((item) => wanted.has(item.id) && canSelect(item))) return
    const apply = <T extends (typeof nodes)[number] | (typeof edges)[number]>(list: T[]): T[] =>
      list.map((item) => {
        const selected = wanted.has(item.id) && canSelect(item)
        return !!item.selected === selected ? item : { ...item, selected }
      })
    store.set('nodes', apply)
    store.set('edges', apply)
  }, [previous, store, canSelect])

  return { canReselect: previous.length > 0, reselect }
}
