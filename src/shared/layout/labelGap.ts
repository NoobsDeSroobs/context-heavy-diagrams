import { EDGE_STYLE_DEFAULTS } from '../styling/styleDefaults.ts'
import { labelTargetGap } from './labelClearance.ts'
import { DEFAULT_LAYER_GAP } from './layeredLayout.ts'

// The most a layer gap grows for a label: a very long label wraps in the app instead.
const MAX_LAYER_GAP = 400

// The gap between layers that leaves room for the edge labels between them, along the way the edges
// run, never less than the default.
export function layerGapForLabels(labels: readonly string[], direction: 'down' | 'right'): number {
  const font = { size: EDGE_STYLE_DEFAULTS.fontSize, weight: EDGE_STYLE_DEFAULTS.fontWeight }
  const needed = labels
    .filter((label) => label.trim() !== '')
    .map((label) => labelTargetGap(label, font, direction === 'right'))
  return Math.min(MAX_LAYER_GAP, Math.max(DEFAULT_LAYER_GAP, ...needed))
}
