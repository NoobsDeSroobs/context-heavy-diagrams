import type { ReactFlowInstance } from '@xyflow/react'

const PAN_MS = 300
const FLASH_MS = 900
const RING = '0 0 0 3px var(--search-match-color)'

// Draws the eye to an element that changed without looking any different. The view moves only when
// none of the element is on screen.
export function showElement(flow: ReactFlowInstance, nodeId: string): void {
  const node = flow.getInternalNode(nodeId)
  const pane = document.querySelector('.react-flow')
  // One hidden by a set is not gone to: the notice about hidden elements tells of it.
  if (!node || node.hidden || !pane) return
  const { x, y, zoom } = flow.getViewport()
  const at = node.internals.positionAbsolute
  const width = node.measured?.width ?? 0
  const height = node.measured?.height ?? 0
  const left = at.x * zoom + x
  const top = at.y * zoom + y
  const view = pane.getBoundingClientRect()
  const off =
    left + width * zoom < 0 || top + height * zoom < 0 || left > view.width || top > view.height
  if (off) {
    void flow.setCenter(at.x + width / 2, at.y + height / 2, { zoom, duration: PAN_MS })
  }
  // An element off screen may not be in the page until the view has moved.
  setTimeout(() => flash(nodeId), off ? PAN_MS + 50 : 0)
}

function flash(nodeId: string): void {
  const element = [...document.querySelectorAll<HTMLElement>('.react-flow__node')].find(
    (el) => el.dataset.id === nodeId
  )
  element?.animate?.(
    [{ boxShadow: RING }, { boxShadow: RING, offset: 0.4 }, { boxShadow: 'none' }],
    { duration: FLASH_MS, easing: 'ease-out' }
  )
}
