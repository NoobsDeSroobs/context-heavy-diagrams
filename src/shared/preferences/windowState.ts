// How a window opens: the size and state the person left the last one in. Only the size and whether
// it was maximized are kept, not the place: a saved place can be on a screen that is gone, and an app
// cannot place a window on Wayland, so the system places new windows.

export interface WindowState {
  width: number
  height: number
  maximized: boolean
}

// The size a window un-maximizes to when nothing is saved, and the smallest one is allowed to open at.
export const DEFAULT_WINDOW_SIZE = { width: 900, height: 670 }
export const MIN_WINDOW_SIZE = { width: 480, height: 320 }
// A stored size beyond this is not a size a person chose.
const MAX_WINDOW_SIDE = 20000

// A stored value, read as a state: anything that is not a usable size is nothing saved.
export function normalizeWindowState(value: unknown): WindowState | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const { width, height, maximized } = value as Record<string, unknown>
  const usable = (side: unknown): side is number =>
    typeof side === 'number' && Number.isFinite(side) && side > 0 && side <= MAX_WINDOW_SIDE
  if (!usable(width) || !usable(height)) return undefined
  return { width: Math.round(width), height: Math.round(height), maximized: maximized === true }
}

export interface WindowOpening {
  width: number
  height: number
  maximize: boolean
}

// What to open with: the saved size, never larger than the screen it opens on (nor smaller than the
// minimum), and maximized as it was left; with nothing saved, the default size, maximized.
export function windowOpening(
  saved: WindowState | undefined,
  screen: { width: number; height: number }
): WindowOpening {
  if (!saved) return { ...DEFAULT_WINDOW_SIZE, maximize: true }
  const fit = (side: number, min: number, room: number): number =>
    Math.max(min, Math.min(side, room))
  return {
    width: fit(saved.width, MIN_WINDOW_SIZE.width, screen.width),
    height: fit(saved.height, MIN_WINDOW_SIZE.height, screen.height),
    maximize: saved.maximized
  }
}
