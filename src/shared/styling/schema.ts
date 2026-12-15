// Style schema. One `style` bag per node, one per edge;
// absent means "current hardcoded look," same as every other optional
// field. `MarkerKind`/`LineStyleKind` are deliberately shape-described
// ("arrowOpen", "crowsFootMany"), not notation-named (the naming-system
// question is deliberately kept out of the schema).
//
// `NodeStyle` and `EdgeStyle` are built from the same small parts, side by side: text, fill, stroke
// and line ends. No part is the parent of another, and the JSON stays flat.

// How the text of an element or label is drawn.
export interface TextStyle {
  fontSize?: number
  fontColor?: string
  fontWeight?: 'normal' | 'bold'
  // Raw CSS font-family value — same "store the render value directly"
  // approach as `fill`/`stroke`, not a semantic enum. The original
  // pass omitted a font-family field entirely; added after-the-fact to
  // close that gap. The property panel currently only offers generic CSS
  // families (sans-serif/serif/monospace/cursive) since a specific named
  // font isn't reliably available on both of this app's target platforms
  // (Windows/Linux) — but the field itself is a plain string precisely so
  // curated specific fonts can be added to the picker later without a
  // schema change.
  fontFamily?: string
  // 0-100, not CSS's native 0-1 — reads more directly as "50%" in a
  // hand-edited file, matching this schema's existing precedent of picking
  // whichever unit is clearest for a human over blindly mirroring the
  // underlying CSS property (see ConnectionPoint's `offset`). Absent means
  // 100 (fully opaque). Per-channel, not one whole-element opacity — a
  // first pass added a single `opacity` field, but that couples "how faded
  // is the text" to "how faded is the fill," which isn't how most people
  // want to fade a shape (e.g. a solid fill behind translucent-feeling
  // text). Rendered via CSS color-mix(), not the `opacity` CSS property.
  fontOpacity?: number
}

// What a shape or container is filled with.
export interface FillStyle {
  fill?: string
  fillOpacity?: number
}

// The outline of an element, or the line itself.
export interface StrokeStyle {
  stroke?: string
  strokeOpacity?: number
  strokeWidth?: number
  lineStyle?: LineStyleKind
}

// The graphics at the two ends of a line.
export interface LineEndsStyle {
  startMarker?: MarkerKind
  endMarker?: MarkerKind
}

// 'lineStyle', 'startMarker' and 'endMarker' are for 'line' nodes only: the same
// fields and vocabulary as EdgeStyle's, added here rather than making DiagramNode.style a union,
// same precedent as LegendEntry's own 'line' kind.
export type NodeStyle = TextStyle &
  FillStyle &
  StrokeStyle &
  LineEndsStyle & {
    textAlign?: 'start' | 'center' | 'end'
  }

export type LineStyleKind = 'solid' | 'dashed' | 'dotted'
export type MarkerKind =
  | 'none'
  | 'arrowOpen'
  | 'arrowClosed'
  | 'circle'
  | 'circleFilled'
  | 'diamond'
  | 'diamondFilled'
  | 'crowsFootOne'
  | 'crowsFootMany'
  | 'crowsFootOneOrMany'
  | 'crowsFootZeroOrOne'
  | 'crowsFootZeroOrMany'

// How an edge moves, to mark something live. Absent means none, the
// only look before this field existed. 'flow': the line's dashes travel from the
// source end towards the target end. 'pulse': a dot travels the same way along it.
export type EdgeAnimation = 'flow' | 'pulse'
// 'forward' runs from the source end to the target end; 'reverse' the other way. Absent means forward.
export type EdgeAnimationDirection = 'forward' | 'reverse'

export type EdgeStyle = TextStyle &
  StrokeStyle &
  LineEndsStyle & {
    animation?: EdgeAnimation
    // Meaningful only with `animation`. A multiplier on the normal speed: 2 is twice as fast, 0.5 half
    // as fast. Absent means 1; a stored value outside 0.1 to 10 is drawn at the nearest end of it.
    animationSpeed?: number
    animationDirection?: EdgeAnimationDirection
    // 'pulse' only: the distance between pulses, in pixels, so a stream of them runs along the edge.
    // Absent or 0 means one pulse at a time; a negative value is read as 0.
    pulseDistance?: number
    // The length of a dash and of the gap after it, in pixels, for a dashed, dotted or flowing line;
    // absent means what the line style draws.
    dashLength?: number
    dashGap?: number
    // 0-1 fraction along the rendered path, same convention as
    // ConnectionPoint's `offset` — stays meaningful if the edge's endpoints
    // move, unlike a fixed pixel offset. Absent means 0.5 (today's only
    // behavior, the path midpoint).
    labelPosition?: number
    // How the label sits on the edge: 'horizontal' is the box on the edge's label position; 'following'
    // bends the text along the edge, on a background that wraps the letters. Absent means
    // horizontal, the only look before this field existed. On a step or smoothstep edge the text
    // flows from one straight segment to the next.
    labelMode?: 'horizontal' | 'following'
    // Following only: how far the text is from the line, as a multiple of the label's font size,
    // so it follows the font. 0 puts the text on the line, positive raises it (1.25 is "above"),
    // negative lowers it. Absent means 1.25.
    labelOffset?: number
    // A portal: the edge is drawn broken between these two fractions (0-1) of its path's length,
    // with a mark and a number at each end of the gap. Both are needed, start before end; without
    // both the edge is drawn whole. A way of drawing only: the edge is one whole edge to everything
    // else. `portalNumber` is a number the person typed, else it comes from the order in the file.
    portalStart?: number
    portalEnd?: number
    portalNumber?: number
    // How the path is routed between the two endpoints.
    // 'straight'/'step'/'smoothstep' are React Flow's own built-in path
    // entities; 'catmullRom' reuses the freeform-line curve math (see
    // bendablePath.ts) with DiagramEdge.points as manual bend
    // points. Absent means today's only behavior, a plain bezier
    // (React Flow's default, plus the edgeStraightSegmentLength lead-in/out
    // setting) — kept as the omitted default rather than an explicit
    // `'bezier'` value, same "absent means current hardcoded look"
    // convention as every other style field.
    routingStyle?: 'straight' | 'step' | 'smoothstep' | 'catmullRom'
  }
