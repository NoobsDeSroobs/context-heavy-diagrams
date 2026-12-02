import { EDGE_STYLE_DEFAULTS } from '../styling/styleDefaults.ts'
import { labelNeededGap } from './labelClearance.ts'
import { DEFAULT_LAYER_GAP } from './layeredLayout.ts'

// The most a layer gap grows for a label: a very long label wraps in the app instead.
const MAX_LAYER_GAP = 400

// What of an edge decides the room its label needs: the label, where along the edge it sits, its end
// graphics and its font.
export interface GapEdge {
  label?: string
  style?: {
    labelPosition?: number
    startMarker?: unknown
    endMarker?: unknown
    fontSize?: number
    fontWeight?: string
  }
}

// The gap between layers that leaves every label the room the layout check asks for, along the way
// the edges run, never less than the default. Elements narrower than their layer are centred in it,
// so the gap an edge really has is never smaller than this.
export function layerGapForEdges(edges: readonly GapEdge[], direction: 'down' | 'right'): number {
  const needed = edges
    .filter((edge) => (edge.label ?? '').trim() !== '')
    .map((edge) =>
      labelNeededGap(
        edge.label as string,
        {
          size: edge.style?.fontSize ?? EDGE_STYLE_DEFAULTS.fontSize,
          weight: edge.style?.fontWeight === 'bold' ? 'bold' : EDGE_STYLE_DEFAULTS.fontWeight
        },
        direction === 'right',
        {
          startMarker: edge.style?.startMarker,
          endMarker: edge.style?.endMarker,
          position: edge.style?.labelPosition
        }
      )
    )
  return Math.min(MAX_LAYER_GAP, Math.max(DEFAULT_LAYER_GAP, ...needed))
}
