import type { ProOptions } from '@xyflow/react'
import EntityNode from '../nodes/EntityNode'
import TextNode from '../nodes/TextNode'
import ContainerNode from '../nodes/ContainerNode'
import LineNode from '../nodes/LineNode'
import StencilNode from '../nodes/StencilNode'
import LabeledEdge from '../edges/LabeledEdge'
import { DEFAULT_EDGE_MARKER_END } from '../edges/markerIds'

// Defined at module scope so React Flow gets a stable reference — recreating
// these objects every render triggers a React Flow warning and remounts. Shared by the editing
// canvas and the compare window, so both draw an element the same way.
export const nodeTypes = {
  entity: EntityNode,
  text: TextNode,
  container: ContainerNode,
  line: LineNode,
  stencil: StencilNode
}
export const edgeTypes = { labeled: LabeledEdge }

// Static, at module scope, so React Flow gets a stable reference (same reason as
// nodeTypes/edgeTypes above): EdgeWrapper reads defaultEdgeOptions through its own unguarded
// useStore selector, so a fresh object per render would re-render every edge.
//
// markerEnd is the id of this app's context-stroke marker (edgeMarkers.tsx), not RF's
// { type: MarkerType.ArrowClosed }. RF colours that one from a `defaultColor` this app never sets,
// so it stayed stock grey and washed out on a light PNG export. RF leaves a string alone when it
// builds its own marker defs (createMarkerIds only acts on object markers), and the arrowhead then
// inherits whatever colour the edge draws in, live or exported. The string must be the bare id, not
// a `url(#id)`: RF wraps it in `url('#…')` itself (see DEFAULT_EDGE_MARKER_END).
export const DEFAULT_EDGE_OPTIONS = {
  type: 'labeled',
  markerEnd: DEFAULT_EDGE_MARKER_END
}

// Hides the "React Flow" link React Flow draws in the corner; the library is credited in the About
// dialog and the third-party notices instead (ADR 0179).
export const HIDE_ATTRIBUTION: ProOptions = { hideAttribution: true }

// A constant, since a new array on each render would count as a changed prop.
export const DELETE_KEYS = ['Delete', 'Backspace']
