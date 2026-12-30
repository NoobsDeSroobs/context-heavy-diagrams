import { useCallback, useSyncExternalStore, type Dispatch, type SetStateAction } from 'react'
import type { DiagramState, DiagramStore } from './diagramStore'

// One field of the store, used like the pair `useState` returns.
export function useDiagramField<K extends keyof DiagramState>(
  store: DiagramStore,
  key: K
): [DiagramState[K], Dispatch<SetStateAction<DiagramState[K]>>] {
  const value = useSyncExternalStore(store.subscribe, () => store.get()[key])
  const setValue = useCallback(
    (action: SetStateAction<DiagramState[K]>) => store.set(key, action),
    [store, key]
  )
  return [value, setValue]
}
