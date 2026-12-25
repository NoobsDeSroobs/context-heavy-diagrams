// How a comparison is marked, for whatever draws one outside the app: the compare window's own
// colours and strengths (compare.css), which a test holds these to, so an export looks as the app
// does.

import type { CompareStatus } from './classify.ts'

export const STATUS_ORDER: CompareStatus[] = ['added', 'removed', 'links', 'content', 'restyled']

export const STATUS_COLOR: Record<CompareStatus, string> = {
  added: '#2da44e',
  removed: '#e5484d',
  links: '#f97316',
  content: '#facc15',
  restyled: '#d946ef'
}

// The disc with the paint brush, on an element whose cosmetic look changed.
export const COSMETIC_COLOR = '#6475e8'

export const REMOVED_OPACITY = 0.75
// A removed element's outline is dashed, as its legend swatch is.
export const REMOVED_OUTLINE_DASH = '9 6'

// The compare window dims as strongly as Isolate mode does; this is that preference's default.
export const DIM_OPACITY = 0.5
