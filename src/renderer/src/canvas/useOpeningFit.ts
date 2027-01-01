import { useEffect, useState } from 'react'
import { useReactFlow, useStore } from '@xyflow/react'

// Fits the view to the first elements there are, once every one of them has been measured. React
// Flow's own `fitView` runs on the first measurement, which may cover only some of them and leave
// the rest outside the view. Until this says done, everything has to be drawn: an element that is
// not drawn is never measured.
export function useOpeningFit(): boolean {
  const rf = useReactFlow()
  const [fitted, setFitted] = useState(false)
  // Not useNodesInitialized, which stays false where nothing applies node changes.
  const measured = useStore(
    (s) =>
      !fitted &&
      s.nodeLookup.size > 0 &&
      [...s.nodeLookup.values()].every((n) => n.hidden || n.internals.handleBounds !== undefined)
  )
  useEffect(() => {
    if (measured) void rf.fitView().then(() => setFitted(true))
  }, [measured, rf])
  return fitted
}
