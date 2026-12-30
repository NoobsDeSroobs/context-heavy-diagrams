import { useCallback, useRef } from 'react'
import { flushSync } from 'react-dom'
import { useDiagramContext } from './useDiagramContext'

// One undo step for a drag that writes as the mouse moves. The first write opens the step, so a
// press without a drag takes none. Each write is flushed, so that React Flow has reported it back
// while the step is still open: its report would otherwise arrive after `end` and take a step of
// its own.
export function useDragStep(): { write: (change: () => void) => void; end: () => void } {
  const { beginContinuousEdit, endContinuousEdit } = useDiagramContext()
  const open = useRef(false)

  const write = useCallback(
    (change: () => void) => {
      beginContinuousEdit()
      open.current = true
      flushSync(change)
    },
    [beginContinuousEdit]
  )

  const end = useCallback(() => {
    if (!open.current) return
    open.current = false
    endContinuousEdit()
  }, [endContinuousEdit])

  return { write, end }
}
