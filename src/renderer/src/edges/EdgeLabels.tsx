import { createContext, useContext, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { EdgeLabelRenderer, useStore, type ReactFlowState } from '@xyflow/react'

// React Flow's own EdgeLabelRenderer looks its target up with a querySelector in a store selector,
// once per edge on every store update, which is a visible part of a drag in a large diagram. The
// canvas looks the target up once and hands it down here; where there is no provider (the compare
// view) the library's component is used as it is.
const EdgeLabelTargetContext = createContext<HTMLElement | null | undefined>(undefined)

const selectTarget = (state: ReactFlowState): HTMLElement | null =>
  state.domNode?.querySelector<HTMLElement>('.react-flow__edgelabel-renderer') ?? null

export function EdgeLabelTargetProvider({ children }: { children: ReactNode }): ReactElement {
  const target = useStore(selectTarget)
  return (
    <EdgeLabelTargetContext.Provider value={target}>{children}</EdgeLabelTargetContext.Provider>
  )
}

/** Draws an edge's label parts above the edges, like React Flow's EdgeLabelRenderer. */
export function EdgeLabels({ children }: { children: ReactNode }): ReactElement | null {
  const target = useContext(EdgeLabelTargetContext)
  if (target === undefined) return <EdgeLabelRenderer>{children}</EdgeLabelRenderer>
  return target ? createPortal(children, target) : null
}
