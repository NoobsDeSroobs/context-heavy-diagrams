import type { Bounds } from './alignment'

// Which elements a dragged one may line up with (ADR 0019). Every element used to be a candidate for
// every drag; two rules narrow that, for how the guides feel and for how much work a drag step does.

// A container snaps only to containers: dragged by itself it has no use for the lines of the entities,
// text and lines around it, and in a diagram of a hundred entities they crowd the guides. The other
// kinds snap to anything.
export function mayBeSnapTarget(
  draggedType: string | undefined,
  targetType: string | undefined
): boolean {
  if (draggedType === 'container') return targetType === 'container'
  return true
}

// What cannot be seen cannot be lined up with, so only elements that touch the window are compared.
// `view` is the window in flow coordinates; null (unknown) leaves every element in.
export function isInView(bounds: Bounds, view: Bounds | null): boolean {
  if (!view) return true
  return (
    bounds.right >= view.left &&
    bounds.left <= view.right &&
    bounds.bottom >= view.top &&
    bounds.top <= view.bottom
  )
}

// The window a canvas of this size shows through this viewport (React Flow's x, y and zoom), in flow
// coordinates.
export function viewBounds(
  viewport: { x: number; y: number; zoom: number },
  width: number,
  height: number
): Bounds {
  const left = -viewport.x / viewport.zoom
  const top = -viewport.y / viewport.zoom
  const right = left + width / viewport.zoom
  const bottom = top + height / viewport.zoom
  return {
    left,
    right,
    top,
    bottom,
    centerX: (left + right) / 2,
    centerY: (top + bottom) / 2
  }
}
