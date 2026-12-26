import { useRef, type PointerEvent as ReactPointerEvent } from 'react'

export interface FrameRect {
  x: number
  y: number
  width: number
  height: number
}

type Handlers = {
  onPointerDown: (event: ReactPointerEvent) => void
  onPointerMove: (event: ReactPointerEvent) => void
  onPointerUp: (event: ReactPointerEvent) => void
  onPointerCancel: (event: ReactPointerEvent) => void
}

// How much of a window stays on screen however it is dragged, so it can always be taken hold of.
const KEEP = 40
const HEADER = 26

const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), Math.max(low, high))

// A control in a window's header is pressed, not dragged by.
const isControl = (target: EventTarget): boolean =>
  target instanceof Element && target.closest('button, input, textarea, a') !== null

// Moving a floating window by its header and resizing it by a corner handle. The rectangle belongs to
// the caller, so a window can hand its place to another.
export function useFloatingFrame(
  rect: FrameRect,
  onChange: (next: FrameRect) => void,
  min: { width: number; height: number }
): { headerProps: Handlers; resizeProps: Handlers } {
  const start = useRef<{ px: number; py: number; rect: FrameRect } | null>(null)

  const end = (event: ReactPointerEvent): void => {
    start.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
  }
  const begin = (event: ReactPointerEvent): void => {
    event.currentTarget.setPointerCapture(event.pointerId)
    start.current = { px: event.clientX, py: event.clientY, rect }
  }

  return {
    headerProps: {
      onPointerDown: (event) => {
        if (event.button !== 0 || isControl(event.target)) return
        begin(event)
      },
      onPointerMove: (event) => {
        const s = start.current
        if (!s) return
        onChange({
          ...s.rect,
          x: clamp(s.rect.x + event.clientX - s.px, KEEP - s.rect.width, window.innerWidth - KEEP),
          y: clamp(s.rect.y + event.clientY - s.py, 0, window.innerHeight - HEADER)
        })
      },
      onPointerUp: end,
      onPointerCancel: end
    },
    resizeProps: {
      onPointerDown: (event) => {
        if (event.button !== 0) return
        event.stopPropagation()
        begin(event)
      },
      onPointerMove: (event) => {
        const s = start.current
        if (!s) return
        onChange({
          ...s.rect,
          width: Math.max(min.width, s.rect.width + event.clientX - s.px),
          height: Math.max(min.height, s.rect.height + event.clientY - s.py)
        })
      },
      onPointerUp: end,
      onPointerCancel: end
    }
  }
}
