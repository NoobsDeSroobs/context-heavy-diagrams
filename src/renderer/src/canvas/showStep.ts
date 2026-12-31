import type { ReactFlowInstance } from '@xyflow/react'
import { boxOf, type Box, type StepShow } from './stepShow'

const PAN_MS = 300
const FLASH_MS = 900
const COLOR = 'var(--search-match-color)'
const RING = `0 0 0 3px ${COLOR}`
const SHADOW = `drop-shadow(0 0 3px ${COLOR})`
const GLOW = `${SHADOW} ${SHADOW} ${SHADOW}`

// Draws the eye to what a step did: the view moves only when nothing of it is on screen, at the
// same zoom, and the elements it changed are flashed.
export function showStep(flow: ReactFlowInstance, { flash, seen, now }: StepShow): void {
  const moved = now.length > 0 && bringIntoView(flow, seen, now)
  // Taken now: the canvas may be gone, and with it the document (in a test), when the timer fires.
  const pane = document.querySelector('.react-flow')
  if (flash.length === 0 || !pane) return
  // An element off screen may not be in the page until the view has moved, and a connection brought
  // back is drawn only once its elements have been measured.
  setTimeout(() => pulse(pane, flash), moved ? PAN_MS + 50 : 50)
}

// The same for one element, for a change that was not a step taken: a note read from its file.
export function showElement(flow: ReactFlowInstance, nodeId: string): void {
  const nodes = flow.getNodes()
  const node = nodes.find((n) => n.id === nodeId)
  // One hidden by a set is not gone to.
  if (!node || node.hidden) return
  const box = boxOf(node, nodes)
  showStep(flow, { flash: [nodeId], seen: [box], now: [box] })
}

function bringIntoView(flow: ReactFlowInstance, seen: Box[], now: Box[]): boolean {
  const pane = document.querySelector('.react-flow')
  if (!pane) return false
  const { x, y, zoom } = flow.getViewport()
  const view = pane.getBoundingClientRect()
  const onScreen = (box: Box): boolean => {
    const left = box.x * zoom + x
    const top = box.y * zoom + y
    return (
      left + box.width * zoom >= 0 &&
      top + box.height * zoom >= 0 &&
      left <= view.width &&
      top <= view.height
    )
  }
  if (seen.some(onScreen)) return false
  // The middle of all of it, or of the first where that would be a gap between them.
  const left = Math.min(...now.map((b) => b.x))
  const top = Math.min(...now.map((b) => b.y))
  const width = Math.max(...now.map((b) => b.x + b.width)) - left
  const height = Math.max(...now.map((b) => b.y + b.height)) - top
  const fits = width * zoom <= view.width && height * zoom <= view.height
  const target = fits ? { x: left, y: top, width, height } : now[0]
  void flow.setCenter(target.x + target.width / 2, target.y + target.height / 2, {
    zoom,
    duration: PAN_MS
  })
  return true
}

function pulse(pane: Element, ids: string[]): void {
  const wanted = new Set(ids)
  pane
    .querySelectorAll<HTMLElement | SVGElement>('.react-flow__node, .react-flow__edge')
    .forEach((element) => {
      if (!wanted.has(element.dataset.id ?? '')) return
      const edge = element.classList.contains('react-flow__edge')
      // An edge has no box to ring: it glows along its line. A thicker line would swell its
      // arrowheads.
      const lit = edge ? { filter: GLOW } : { boxShadow: RING }
      const out = edge ? { filter: 'none' } : { boxShadow: 'none' }
      element.animate?.([lit, { ...lit, offset: 0.4 }, out], {
        duration: FLASH_MS,
        easing: 'ease-out'
      })
    })
}
