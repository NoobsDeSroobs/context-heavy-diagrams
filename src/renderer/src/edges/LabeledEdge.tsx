import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent
} from 'react'
import { BaseEdge, useReactFlow, type EdgeProps } from '@xyflow/react'
import { EdgeLabels } from './EdgeLabels'
import type { EdgeStyle, LinePoint, MetadataEntry } from '@shared/diagram'
import { GATE_COLOR, GATE_HALF, GATE_WIDTH } from '@shared/crossings/crossings'
import { buildEdgePath } from '@shared/geometry/edgePath'
import { trimPath } from '@shared/geometry/trimPath'
import { markerTrim } from '@shared/export/markerShapes'
import { ratioNearest } from '@shared/geometry/pathSampling'
import {
  PORTAL_COLOR,
  movePortalEnd,
  pathLength,
  readPortal,
  splitPath
} from '@shared/portals/portals'
import PortalMarks from './PortalMarks'
import {
  orthogonalRouteVertices,
  orthogonalSegments,
  moveOrthogonalSegment,
  type OrthoSegment
} from '@shared/geometry/orthogonalPath'
import EditableLabel from '../ui/EditableLabel'
import SvgLabel from './SvgLabel'
import {
  DEFAULT_FOLLOWING_OFFSET,
  followingText,
  followsItsEdge
} from '@shared/edges/followingLabel'
import { layoutFollowingOnRoute } from '@shared/edges/segmentedLabel'
import { layoutHorizontalLabel, resolveLabelBackground } from '@shared/edges/labelBackground'
import HighlightChips from '../tagging/HighlightChips'
import { useDiagramContext } from '../canvas/useDiagramContext'
import { useEdgeGates } from './useEdgeGates'
import { HIGHLIGHT_BORDER_WIDTH } from '@shared/tagging/highlights'
import { EDGE_STYLE_DEFAULTS } from '@shared/styling/styleDefaults'
import {
  flowLoop,
  knownAnimation,
  knownDirection,
  knownPulseDistance,
  knownSpeed,
  pulseLoop,
  pulseRadius
} from '@shared/styling/edgeAnimation'
import { dasharrayOf, dashPattern } from '@shared/styling/edgeDash'
import { isolateStyle } from '../search/search'
import { withOpacity } from '../styling/colorOpacity'
import { themeAdaptiveColor } from '../styling/themeAdaptiveColor'
import { markerUrl } from './markerIds'

// The default stroke width and colour (a little thicker than React Flow's stock
// 1px, and a concrete colour so a PNG export has something to copy) are data in
// styleDefaults.ts, shared with the property panel. They are always
// applied inline (see computedStyle below), because a selected edge's width is
// "whatever it already is, plus a bit" and needs a real number to start from.
// base.css still carries the same colour for React Flow's own fallback edge; a
// test keeps the two equal.
const DEFAULT_STROKE_WIDTH = EDGE_STYLE_DEFAULTS.strokeWidth
// Additive, not a replacement value — composes with the highlight-override
// width (ADR 0025) instead of competing with it, so a highlighted *and*
// selected edge just gets both effects layered.
const SELECTED_STROKE_WIDTH_DELTA = 2
const BEND_POINT_HANDLE_SIZE = 10
// Draggable segment handle for step/smoothstep routing — a short
// bar laid along the segment, long side across the drag direction.
const SEGMENT_HANDLE_LONG = 28
const SEGMENT_HANDLE_SHORT = 10
// Width of the invisible hover hit-path — matches React Flow's
// own default edge interactionWidth (20) so hovering near the edge behaves
// the same as clicking near it. Rendered on top of BaseEdge so it, not
// BaseEdge's own interaction path, is the topmost element under the pointer
// and its pointerenter/leave actually fire; clicks/right-clicks bubble up
// to React Flow's own `.react-flow__edge` <g> handler unchanged.
const HOVER_HIT_WIDTH = 20
const HOVER_GRACE_MS = 150

// Point at an arbitrary fraction of the path's arc length,
// also used for the plain midpoint (ratio 0.5), so a label
// stays centered on the *whole* rendered path, straight lead-in segments
// included, not just its curved middle portion. SVG path geometry doesn't
// depend on DOM attachment or layout, so a throwaway, never-inserted
// <path> is enough; no ref/measurement pass needed.
function pointAtRatio(pathD: string, ratio: number): { x: number; y: number } {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', pathD)
  const length = path.getTotalLength()
  const point = path.getPointAtLength(length * ratio)
  return { x: point.x, y: point.y }
}

function pathLengthOf(pathD: string): number {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', pathD)
  return path.getTotalLength()
}

// One shared empty list, so an edge with no bend points has a stable `bendPoints`
// identity across renders and the hooks below that depend on it do not re-run.
const NO_POINTS: LinePoint[] = []

// The label sits at `style.labelPosition` along the path (midpoint when unset); Alt+drag on it
// moves it. The label is always rendered, even empty, so there is something to
// double-click to add one.
//
// Style: `style`/`markerEnd` arriving as props are React Flow's resolution of
// defaultEdgeOptions (Canvas.tsx) for an edge with no style override, used as-is when data.style
// leaves a field unset, so an unstyled edge keeps today's look. `markerStart` has no such default
// (RF only auto-generates markerEnd), so it is only set through an explicit style override.
function LabeledEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  source,
  target,
  style,
  markerEnd,
  markerStart,
  selected,
  data
}: EdgeProps): React.JSX.Element {
  const { updateEdgeData, screenToFlowPosition, setCenter, getZoom } = useReactFlow()
  const {
    matchHighlights,
    edgeStraightSegmentLength,
    theme,
    pushSnapshot,
    beginContinuousEdit,
    endContinuousEdit,
    openContextMenu,
    gravityPresets,
    searchMatchIds,
    isolateActive,
    isolateOpacity,
    showCrossings,
    pendingLabelEditId,
    clearPendingLabelEdit,
    portalMark = 'tilde',
    portalNumbers,
    edgeLengths,
    edgeLabelBackground
  } = useDiagramContext()
  const edgeStyle = data?.style as EdgeStyle | undefined
  const routingStyle = edgeStyle?.routingStyle
  const highlightMatches = matchHighlights(
    data?.metadata as Record<string, MetadataEntry> | undefined
  )
  // Bend-point visibility: hovered or selected or a point is actively being
  // dragged right now — the last case so a fast drag that strays off the
  // path mid-gesture doesn't hide the very point being dragged. Hover is
  // per-edge local state, set from the invisible hit-path
  // rendered below — it used to be a single hoveredEdgeId in Canvas.tsx
  // materialized onto edge.data, which rewrote the whole edges array on
  // every hover.
  const [hovered, setHoveredNow] = useState(false)
  // Leaving the hover surface ends the hover a moment later, not at once: the segment handles lie
  // over it, so the pointer leaves the surface just before it lands on a handle, and a handle that
  // vanished on the way could not be grabbed.
  const hoverEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const setHovered = useCallback((on: boolean) => {
    clearTimeout(hoverEnd.current)
    if (on) setHoveredNow(true)
    else hoverEnd.current = setTimeout(() => setHoveredNow(false), HOVER_GRACE_MS)
  }, [])
  useEffect(() => () => clearTimeout(hoverEnd.current), [])
  const [draggingPointIndex, setDraggingPointIndex] = useState<number | null>(null)
  const [draggingSegmentIndex, setDraggingSegmentIndex] = useState<number | null>(null)
  const bendPointsVisible = hovered || selected || draggingPointIndex !== null
  const segmentHandlesVisible = hovered || selected || draggingSegmentIndex !== null
  const bendPoints = (data?.points as LinePoint[] | undefined) ?? NO_POINTS
  const isOrthogonal = routingStyle === 'step' || routingStyle === 'smoothstep'

  // Expanded orthogonal vertex list (source, synthetic corners, waypoints,
  // target) for step/smoothstep routing — the single source both the rendered
  // path and the segment drag handles derive from. Null for every other
  // routing style, so catmull-rom / bezier / straight are wholly untouched.
  const orthoVertices = useMemo(
    () =>
      isOrthogonal
        ? orthogonalRouteVertices(
            { x: sourceX, y: sourceY },
            sourcePosition,
            bendPoints,
            { x: targetX, y: targetY },
            targetPosition
          )
        : null,
    [isOrthogonal, sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, bendPoints]
  )

  // Routing lives in the shared buildEdgePath, which the SVG export calls too (ADR
  // 0124), so the exported file draws the same geometry.
  const edgePath = useMemo(
    () =>
      buildEdgePath(
        routingStyle,
        { x: sourceX, y: sourceY, side: sourcePosition },
        { x: targetX, y: targetY, side: targetPosition },
        bendPoints,
        edgeStraightSegmentLength
      ),
    [
      routingStyle,
      sourceX,
      sourceY,
      sourcePosition,
      targetX,
      targetY,
      targetPosition,
      bendPoints,
      edgeStraightSegmentLength
    ]
  )

  // A portal draws the edge broken: the two drawn parts and the marks come from the shared
  // splitPath, so the SVG export draws the same. It is only a way of drawing; the edge below is
  // still the whole path to everything else. undefined means a whole edge.
  const portalStart = edgeStyle?.portalStart
  const portalEnd = edgeStyle?.portalEnd
  const portalTyped = edgeStyle?.portalNumber
  const portal = useMemo(
    () => readPortal({ portalStart, portalEnd, portalNumber: portalTyped }),
    [portalStart, portalEnd, portalTyped]
  )
  const split = useMemo(
    () => (portal ? splitPath(edgePath, portal) : undefined),
    [edgePath, portal]
  )
  const portalNumber = portalNumbers?.get(id) ?? portal?.number ?? 1
  const [markHovered, setMarkHovered] = useState(false)
  // The property panel sizes a new gap from the length of the drawn edge. Lazy: the length is only
  // measured when asked for.
  useEffect(() => {
    if (!edgeLengths) return undefined
    edgeLengths.set(id, () => pathLength(edgePath))
    return () => {
      edgeLengths.delete(id)
    }
  }, [edgeLengths, id, edgePath])

  // Animation runs from the source end to the target end unless reversed, so it follows
  // the arrow of the active edge direction set. Only a 'pulse' with a single dot needs the path's
  // length, for its speed.
  const animation = knownAnimation(edgeStyle?.animation)
  const animationSpeed = knownSpeed(edgeStyle?.animationSpeed)
  const animationReversed = knownDirection(edgeStyle?.animationDirection) === 'reverse'
  const pulseDots = pulseRadius(
    highlightMatches.length === 1
      ? HIGHLIGHT_BORDER_WIDTH
      : (edgeStyle?.strokeWidth ?? DEFAULT_STROKE_WIDTH)
  )
  const storedPulseDistance = edgeStyle?.pulseDistance
  const pulse = useMemo(
    () =>
      animation === 'pulse'
        ? pulseLoop(
            pathLengthOf(edgePath),
            knownPulseDistance(storedPulseDistance, pulseDots),
            pulseDots,
            animationSpeed
          )
        : null,
    [animation, edgePath, storedPulseDistance, pulseDots, animationSpeed]
  )
  const linePattern = dashPattern(edgeStyle ?? {})
  const flowPattern = animation === 'flow' ? dashPattern(edgeStyle ?? {}, true) : undefined
  const flow = flowPattern ? flowLoop(flowPattern, animationSpeed) : null

  const labelRatio = edgeStyle?.labelPosition
  const { x: labelX, y: labelY } = useMemo(
    () => pointAtRatio(edgePath, labelRatio ?? 0.5),
    [edgePath, labelRatio]
  )

  // A following label bends its text along the edge (a step or smoothstep edge flows it from one
  // segment to the next). One with no text is horizontal; while the text is being edited the label
  // is flat too, so it can be written. The label the person typed keeps its lines: it is only drawn as
  // one line.
  const label = String(data?.label ?? '')
  const labelSize = edgeStyle?.fontSize ?? EDGE_STYLE_DEFAULTS.fontSize
  const labelWeight = edgeStyle?.fontWeight ?? EDGE_STYLE_DEFAULTS.fontWeight
  const labelFamily = edgeStyle?.fontFamily
  const labelOffset = edgeStyle?.labelOffset ?? DEFAULT_FOLLOWING_OFFSET
  const wantsFollowing = followsItsEdge(edgeStyle)
  const followed = followingText(label)
  const followLayout = useMemo(
    () =>
      wantsFollowing
        ? layoutFollowingOnRoute(
            edgePath,
            routingStyle,
            labelRatio ?? 0.5,
            followed,
            { size: labelSize, weight: labelWeight, family: labelFamily },
            labelOffset
          )
        : undefined,
    [
      wantsFollowing,
      edgePath,
      routingStyle,
      labelRatio,
      followed,
      labelSize,
      labelWeight,
      labelFamily,
      labelOffset
    ]
  )
  // The text drawn as strokes and not in a box: a label that follows its edge, or a horizontal one
  // whose background is the shrinkwrap (one run for each line, centred on the label's place).
  const labelBackground = resolveLabelBackground(edgeLabelBackground)
  const wantsShrinkwrap = !wantsFollowing && labelBackground.horizontal === 'shrinkwrap'
  const flatLayout = useMemo(
    () =>
      wantsShrinkwrap
        ? layoutHorizontalLabel({ x: labelX, y: labelY }, label, {
            size: labelSize,
            weight: labelWeight,
            family: labelFamily
          })
        : undefined,
    [wantsShrinkwrap, labelX, labelY, label, labelSize, labelWeight, labelFamily]
  )
  const svgLayout = followLayout ?? flatLayout
  const svgBackground = followLayout ? labelBackground.following : 'shrinkwrap'
  const [flatEditing, setFlatEditing] = useState(false)
  const onFlatEditStarted = useCallback(() => {
    setFlatEditing(true)
    clearPendingLabelEdit()
  }, [clearPendingLabelEdit, setFlatEditing])
  const onFlatEditEnd = useCallback(() => setFlatEditing(false), [setFlatEditing])
  const flat = flatEditing || pendingLabelEditId === id
  const svgShown = svgLayout !== undefined && !flat

  // Alt+drag on the label slides it along the path. A native capture-phase listener, as
  // for the duplicate drag, so the press never reaches the label editor or React Flow's pane pan.
  // The point grabbed stays under the pointer, and the undo step opens on the first real change,
  // so an Alt+click leaves none.
  const labelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = labelRef.current
    if (!el) return
    const onDown = (down: MouseEvent): void => {
      if (down.button !== 0 || !down.altKey || down.shiftKey || down.ctrlKey || down.metaKey) return
      if (down.target instanceof Element && down.target.closest('input, textarea')) return
      down.stopPropagation()
      down.preventDefault()
      const grab = screenToFlowPosition({ x: down.clientX, y: down.clientY })
      const start = pointAtRatio(edgePath, labelRatio ?? 0.5)
      const offset = { x: grab.x - start.x, y: grab.y - start.y }
      let last = labelRatio ?? 0.5
      let snapshotted = false
      const onMove = (move: MouseEvent): void => {
        const pointer = screenToFlowPosition({ x: move.clientX, y: move.clientY })
        const ratio =
          Math.round(
            ratioNearest(edgePath, { x: pointer.x - offset.x, y: pointer.y - offset.y }) * 1000
          ) / 1000
        if (ratio === last) return
        last = ratio
        if (!snapshotted) {
          beginContinuousEdit()
          snapshotted = true
        }
        updateEdgeData(id, { style: { ...edgeStyle, labelPosition: ratio } })
      }
      const onUp = (): void => {
        if (snapshotted) endContinuousEdit()
        window.removeEventListener('mousemove', onMove)
        window.removeEventListener('mouseup', onUp)
      }
      window.addEventListener('mousemove', onMove)
      window.addEventListener('mouseup', onUp)
    }
    el.addEventListener('mousedown', onDown, true)
    return () => el.removeEventListener('mousedown', onDown, true)
  }, [
    svgShown,
    edgePath,
    labelRatio,
    edgeStyle,
    id,
    beginContinuousEdit,
    endContinuousEdit,
    screenToFlowPosition,
    updateEdgeData
  ])

  // Opacity is per channel (strokeOpacity/fontOpacity), not one whole-element value (see
  // TextStyle.fontOpacity for why). Each is baked into its own colour with color-mix()
  // (withOpacity) and applied separately to the path and the label, because EdgeLabelRenderer
  // portals the label into a DOM container outside the SVG, so it isn't a descendant of the path
  // and inherits nothing from it. Width is always a concrete number, not CSS's default, since a
  // selected edge needs a real base to add the selection delta to (SELECTED_STROKE_WIDTH_DELTA
  // above).
  const baseStrokeWidth =
    highlightMatches.length === 1
      ? HIGHLIGHT_BORDER_WIDTH
      : (edgeStyle?.strokeWidth ?? DEFAULT_STROKE_WIDTH)
  const computedStyle: CSSProperties = {
    ...style,
    // Always a concrete value, same as strokeWidth below — falls back to
    // EDGE_STYLE_DEFAULTS.stroke rather than leaving `stroke` unset for CSS to
    // fill in (see that constant's own comment). strokeOpacity now applies
    // to the default color too, not just an explicit one — previously a
    // strokeOpacity set with no explicit stroke was silently a no-op,
    // since this whole key was omitted in that case.
    stroke: withOpacity(
      edgeStyle?.stroke
        ? themeAdaptiveColor(edgeStyle.stroke, theme)
        : EDGE_STYLE_DEFAULTS.stroke[theme],
      edgeStyle?.strokeOpacity
    ),
    strokeWidth: selected ? baseStrokeWidth + SELECTED_STROKE_WIDTH_DELTA : baseStrokeWidth,
    // The dash pattern of the line style, with the stored length and gap on top; a solid line has
    // none. A flowing line is dashed whatever its line style, and the period is how far one repeat
    // of the pattern is, which the CSS animation (edges.css) moves the dashes by per loop, with how
    // long a loop takes and which way it runs.
    ...(flowPattern
      ? ({
          strokeDasharray: dasharrayOf(flowPattern),
          '--edge-flow-period': flow!.period,
          '--edge-flow-duration': `${flow!.durationMs}ms`,
          '--edge-flow-direction': animationReversed ? 'reverse' : 'normal'
        } as CSSProperties)
      : linePattern
        ? { strokeDasharray: dasharrayOf(linePattern) }
        : {}),
    // A single matching highlight overrides the stroke color, same
    // treatment as EntityNode/ContainerNode's border override — see
    // ADR 0025. Width is handled by baseStrokeWidth above instead of
    // here, so it can still be added to when also selected.
    ...(highlightMatches.length === 1 ? { stroke: highlightMatches[0].color } : {}),
    // Search-result indicator — a glow via filter
    // rather than a stroke/outline override, specifically so it coexists
    // with whatever highlightMatches already did above instead of fighting
    // it for the same `stroke` property. Edges have no CSS `outline`
    // equivalent that follows a path shape (it'd just box the bounding
    // rect), unlike the node components' plain outline treatment.
    ...(searchMatchIds.has(id)
      ? {
          filter:
            'drop-shadow(0 0 3px var(--search-match-color)) drop-shadow(0 0 3px var(--search-match-color))'
        }
      : {}),
    // Selection wins over both the edge's explicit colour and any highlight-match colour, so a
    // selected edge stays findable in a busy diagram whatever its own look; otherwise it is easy to
    // lose track of even with correct handle priority (docs/known-issues.md).
    //
    // A CSS variable (set once on the <ReactFlow> wrapper in Canvas.tsx), not a DiagramContext
    // field: it matters only to the selected edge, so reading it through Context would
    // re-render every edge when it changes. The browser resolves the variable directly, with no
    // re-render even for the selected edge.
    ...(selected ? { stroke: 'var(--selected-edge-highlight-color)' } : {}),
    // "Isolate" — layered last, same as every other
    // override here; opacity doesn't conflict with anything above it so
    // ordering only matters for readability, not correctness.
    ...isolateStyle(id, isolateActive, searchMatchIds, isolateOpacity)
  }
  const computedMarkerEnd =
    edgeStyle?.endMarker !== undefined ? markerUrl(edgeStyle.endMarker) : markerEnd
  const computedMarkerStart =
    edgeStyle?.startMarker !== undefined ? markerUrl(edgeStyle.startMarker) : markerStart
  // The line stops short of the tip of a pointed head, so the tip is not blunted by the end of the
  // line. An edge with no marker of its own is drawn with the built-in ones.
  const drawnWidth = Number(computedStyle.strokeWidth)
  const drawnPath = useMemo(
    () =>
      trimPath(
        edgePath,
        markerTrim(edgeStyle?.startMarker ?? EDGE_STYLE_DEFAULTS.startMarker, drawnWidth),
        markerTrim(edgeStyle?.endMarker ?? EDGE_STYLE_DEFAULTS.endMarker, drawnWidth)
      ),
    [edgePath, edgeStyle?.startMarker, edgeStyle?.endMarker, drawnWidth]
  )
  // With a portal each drawn part keeps only its own end's marker, trimmed the same way.
  const leadPath = useMemo(
    () =>
      split
        ? trimPath(
            split.lead,
            markerTrim(edgeStyle?.startMarker ?? EDGE_STYLE_DEFAULTS.startMarker, drawnWidth),
            0
          )
        : undefined,
    [split, edgeStyle?.startMarker, drawnWidth]
  )
  const tailPath = useMemo(
    () =>
      split
        ? trimPath(
            split.tail,
            0,
            markerTrim(edgeStyle?.endMarker ?? EDGE_STYLE_DEFAULTS.endMarker, drawnWidth)
          )
        : undefined,
    [split, edgeStyle?.endMarker, drawnWidth]
  )

  // A click on a mark goes to the other end of the gap. Alt+drag moves the mark along the edge (the
  // same gesture as the label, and the sliders in the property panel); without Alt a
  // press never moves it, so a mark is not shifted by accident.
  const onPortalMarkDown = useCallback(
    (event: ReactPointerEvent<SVGGElement>, which: 'start' | 'end'): void => {
      if (event.button !== 0 || !portal || !split) return
      event.stopPropagation()
      const draggable = event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey
      const el = event.currentTarget
      el.setPointerCapture(event.pointerId)
      const origin = { x: event.clientX, y: event.clientY }
      const length = pathLength(edgePath)
      const other = which === 'start' ? split.exit : split.entry
      let current = portal
      let moved = false
      let snapshotted = false
      const onMove = (move: PointerEvent): void => {
        if (!moved && Math.hypot(move.clientX - origin.x, move.clientY - origin.y) < 3) return
        moved = true
        if (!draggable) return
        const pointer = screenToFlowPosition({ x: move.clientX, y: move.clientY })
        const next = movePortalEnd(current, which, ratioNearest(edgePath, pointer), length)
        if (next.start === current.start && next.end === current.end) return
        current = next
        if (!snapshotted) {
          beginContinuousEdit()
          snapshotted = true
        }
        updateEdgeData(id, {
          style: { ...edgeStyle, portalStart: next.start, portalEnd: next.end }
        })
      }
      const onUp = (): void => {
        if (snapshotted) endContinuousEdit()
        try {
          el.releasePointerCapture(event.pointerId)
        } catch {
          // already released
        }
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        if (!moved) setCenter(other.x, other.y, { zoom: getZoom(), duration: 250 })
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [
      portal,
      split,
      edgePath,
      edgeStyle,
      id,
      screenToFlowPosition,
      updateEdgeData,
      beginContinuousEdit,
      endContinuousEdit,
      setCenter,
      getZoom
    ]
  )

  const labelStyle: CSSProperties = {
    ...(edgeStyle?.fontSize != null ? { fontSize: edgeStyle.fontSize } : {}),
    ...(edgeStyle?.fontColor
      ? {
          color: withOpacity(themeAdaptiveColor(edgeStyle.fontColor, theme), edgeStyle.fontOpacity)
        }
      : {}),
    ...(edgeStyle?.fontWeight ? { fontWeight: edgeStyle.fontWeight } : {}),
    ...(edgeStyle?.fontFamily ? { fontFamily: edgeStyle.fontFamily } : {})
  }

  // Manual bend points — catmull-rom routing only. Dragging repositions
  // data.points[index] directly, in the same absolute canvas coordinates
  // the schema already stores them in. (step/smoothstep get draggable
  // *segments* instead — see onSegmentPointerDown below.)
  const onBendPointPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, index: number) => {
      event.stopPropagation()
      pushSnapshot()
      setDraggingPointIndex(index)
      const target = event.currentTarget
      target.setPointerCapture(event.pointerId)
      const onMove = (moveEvent: PointerEvent): void => {
        const flowPoint = screenToFlowPosition({ x: moveEvent.clientX, y: moveEvent.clientY })
        updateEdgeData(id, {
          points: bendPoints.map((p, i) =>
            i === index ? { ...p, x: flowPoint.x, y: flowPoint.y } : p
          )
        })
      }
      const onUp = (): void => {
        target.releasePointerCapture(event.pointerId)
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        setDraggingPointIndex(null)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [pushSnapshot, screenToFlowPosition, updateEdgeData, id, bendPoints]
  )

  const onBendPointContextMenu = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>, index: number) => {
      event.preventDefault()
      event.stopPropagation()
      const setGravity = (gravity: number): void => {
        pushSnapshot()
        updateEdgeData(id, {
          points: bendPoints.map((p, i) => (i === index ? { ...p, gravity } : p))
        })
      }
      openContextMenu(event.clientX, event.clientY, [
        ...gravityPresets.map((preset) => ({
          label: preset.label,
          onSelect: () => setGravity(preset.value)
        })),
        {
          label: 'Remove point',
          separatorBefore: true,
          onSelect: () => {
            pushSnapshot()
            updateEdgeData(id, { points: bendPoints.filter((_, i) => i !== index) })
          }
        }
      ])
    },
    [pushSnapshot, openContextMenu, gravityPresets, updateEdgeData, id, bendPoints]
  )

  // Draggable segments for step/smoothstep routing. Each handle
  // sits at a segment midpoint; dragging moves that whole segment along its
  // normal, keeping every corner at 90°. The vertex list is frozen at
  // pointer-down so the segment index the gesture holds stays valid even as
  // moveOrthogonalSegment adds/removes waypoints under it; the result is only
  // simplified (redundant corners dropped) on release.
  const segmentHandles = useMemo<OrthoSegment[]>(
    () =>
      orthoVertices
        ? orthogonalSegments(orthoVertices, {
            sourceSide: sourcePosition,
            targetSide: targetPosition
          })
        : [],
    [orthoVertices, sourcePosition, targetPosition]
  )

  const onSegmentPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, segment: OrthoSegment): void => {
      event.stopPropagation()
      if (!orthoVertices) return
      const frozen = orthoVertices
      pushSnapshot()
      setDraggingSegmentIndex(segment.index)
      const el = event.currentTarget
      el.setPointerCapture(event.pointerId)
      const apply = (moveEvent: PointerEvent, simplifyResult: boolean): void => {
        const flowPoint = screenToFlowPosition({ x: moveEvent.clientX, y: moveEvent.clientY })
        const value = segment.axis === 'h' ? flowPoint.y : flowPoint.x
        updateEdgeData(id, {
          points: moveOrthogonalSegment(
            frozen,
            segment.index,
            segment.axis,
            value,
            simplifyResult,
            {
              sourceSide: sourcePosition,
              targetSide: targetPosition
            }
          )
        })
      }
      const onMove = (moveEvent: PointerEvent): void => apply(moveEvent, false)
      const onUp = (upEvent: PointerEvent): void => {
        apply(upEvent, true)
        // The handle under the pointer may have gone while the segment moved; the window listeners
        // carry the drag, so a lost capture is harmless.
        try {
          el.releasePointerCapture(event.pointerId)
        } catch {
          // already released
        }
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        setDraggingSegmentIndex(null)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [
      orthoVertices,
      sourcePosition,
      targetPosition,
      pushSnapshot,
      screenToFlowPosition,
      updateEdgeData,
      id
    ]
  )

  const gates = useEdgeGates(showCrossings, source, target, edgePath)

  const portalMarks = (layer: 'under' | 'over'): React.JSX.Element | null =>
    split ? (
      <PortalMarks
        split={split}
        kind={portalMark}
        number={portalNumber}
        theme={theme}
        layer={layer}
        hot={markHovered}
        onPointerDown={edgeLengths ? onPortalMarkDown : undefined}
        onHover={setMarkHovered}
      />
    ) : null
  const pulsePaths = split && leadPath && tailPath ? [split.lead, split.tail] : [edgePath]

  return (
    <>
      {portalMarks('under')}
      {split && leadPath && tailPath ? (
        <>
          <BaseEdge
            id={id}
            path={leadPath}
            style={computedStyle}
            markerStart={computedMarkerStart}
            className={animation === 'flow' ? 'edge-flow' : undefined}
          />
          <BaseEdge
            id={`${id}-tail`}
            path={tailPath}
            style={computedStyle}
            markerEnd={computedMarkerEnd}
            className={animation === 'flow' ? 'edge-flow' : undefined}
          />
        </>
      ) : (
        <BaseEdge
          id={id}
          path={drawnPath}
          style={computedStyle}
          markerEnd={computedMarkerEnd}
          markerStart={computedMarkerStart}
          className={animation === 'flow' ? 'edge-flow' : undefined}
        />
      )}
      {split && (
        // The hidden part of the edge, drawn dashed between the marks while the edge is selected or
        // a mark is hovered (and while Ctrl is held over it: edges.css), so it can be followed across.
        <path
          d={split.gap}
          className={`edge-portal-gap${selected || markHovered ? ' is-on' : ''}`}
          stroke={PORTAL_COLOR[theme]}
        />
      )}
      {pulse &&
        // The pulses: zero-length dashes with round caps along a copy of the path, in the line's
        // own colour, moved by the same dash animation as a flow (edges.css), which also hides
        // them for reduced motion and in the compare window. Across a portal each drawn part has
        // its own, and nothing is drawn in the gap.
        pulsePaths.map((d, index) => (
          <path
            key={index}
            d={d}
            className="edge-pulse"
            fill="none"
            strokeLinecap="round"
            style={
              {
                stroke: computedStyle.stroke,
                strokeWidth: pulseDots * 2,
                strokeDasharray: pulse.dasharray,
                opacity: computedStyle.opacity,
                pointerEvents: 'none',
                '--edge-flow-period': pulse.period,
                '--edge-flow-duration': `${pulse.durationMs}ms`,
                '--edge-flow-direction': animationReversed ? 'reverse' : 'normal'
              } as CSSProperties
            }
          />
        ))}
      {portalMarks('over')}
      {gates.length > 0 && (
        // Gates where the edge goes through the border of a container: a bar lying along the
        // border, so flat on a horizontal border and upright on a vertical one.
        <g className="edge-crossing-gates" pointerEvents="none">
          {gates.map((g, i) => (
            <line
              key={`${g.containerId}-${i}`}
              x1={g.axis === 'horizontal' ? g.x - GATE_HALF : g.x}
              y1={g.axis === 'horizontal' ? g.y : g.y - GATE_HALF}
              x2={g.axis === 'horizontal' ? g.x + GATE_HALF : g.x}
              y2={g.axis === 'horizontal' ? g.y : g.y + GATE_HALF}
              stroke={GATE_COLOR[theme]}
              strokeWidth={GATE_WIDTH}
              strokeLinecap="round"
            />
          ))}
        </g>
      )}
      {/* Invisible hover surface — see HOVER_HIT_WIDTH. */}
      <path
        className="edge-hover-surface"
        d={split ? `${split.lead} ${split.tail}` : edgePath}
        fill="none"
        stroke="transparent"
        strokeWidth={HOVER_HIT_WIDTH}
        style={{ pointerEvents: 'stroke' }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      />
      <EdgeLabels>
        {svgLayout && svgShown ? (
          // The wrapper is the drawing's own box (the PNG export crops to the label boxes) and
          // lets pointer events through; only the text takes them.
          <div
            ref={labelRef}
            className={`edge-label ${followLayout ? 'edge-label-following' : 'edge-label-shrinkwrap'}${data?.compareClass ? ` ${data.compareClass}` : ''}${data?.fadeClass ? ` ${data.fadeClass}` : ''}`}
            style={{
              position: 'absolute',
              left: svgLayout.box.x,
              top: svgLayout.box.y,
              width: svgLayout.box.width,
              height: svgLayout.box.height,
              pointerEvents: 'none'
            }}
          >
            <SvgLabel
              layout={svgLayout}
              background={svgBackground}
              fontSize={labelSize}
              fontWeight={labelStyle.fontWeight?.toString()}
              fontFamily={labelFamily}
              color={String(labelStyle.color ?? 'var(--default-edge-label-font-color)')}
              onDoubleClick={(event) => {
                event.stopPropagation()
                setFlatEditing(true)
              }}
            />
          </div>
        ) : (
          <div
            ref={labelRef}
            className={`edge-label${data?.compareClass ? ` ${data.compareClass}` : ''}${data?.fadeClass ? ` ${data.fadeClass}` : ''}`}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'all'
            }}
          >
            <EditableLabel
              className="edge-label-text"
              inputClassName="edge-label-input"
              multiline
              autoEdit={flat}
              onAutoEditStarted={onFlatEditStarted}
              onEditEnd={onFlatEditEnd}
              style={labelStyle}
              value={label}
              onCommit={(text) => updateEdgeData(id, { label: text })}
            />
          </div>
        )}
        {highlightMatches.length >= 2 && (
          // Offset above the label point, same anchor coordinates — an
          // edge has no "corner" the way a node does, so this is the
          // closest equivalent to EntityNode/ContainerNode's chip
          // placement (ADR 0025).
          <div
            className="edge-highlight-chips"
            style={{
              position: 'absolute',
              transform: `translate(-50%, -100%) translate(${labelX}px, ${labelY - 10}px)`,
              pointerEvents: 'none'
            }}
          >
            <HighlightChips highlights={highlightMatches} />
          </div>
        )}
        {/* Unlike the catmull-rom bend points (always mounted, opacity-hidden),
            segment handles mount only while visible — an invisible handle
            still captures pointer events, and a busy diagram of step edges
            would otherwise scatter click-eating hotspots at every crossbar.
            `segmentHandlesVisible` stays true for the whole drag gesture
            (draggingSegmentIndex !== null), so pointer capture is never
            interrupted by an unmount. */}
        {isOrthogonal &&
          segmentHandlesVisible &&
          segmentHandles.map((segment) => (
            <div
              key={segment.index}
              className={`edge-segment-handle edge-segment-handle-${segment.axis} nodrag nopan`}
              style={{
                position: 'absolute',
                width: segment.axis === 'h' ? SEGMENT_HANDLE_LONG : SEGMENT_HANDLE_SHORT,
                height: segment.axis === 'h' ? SEGMENT_HANDLE_SHORT : SEGMENT_HANDLE_LONG,
                transform: `translate(-50%, -50%) translate(${segment.mid.x}px, ${segment.mid.y}px)`
              }}
              // The handle lies over the edge's hover surface, so reaching it ends the hover there;
              // it keeps itself shown while the pointer is on it.
              onPointerEnter={() => setHovered(true)}
              onPointerLeave={() => setHovered(false)}
              onPointerDown={(event) => onSegmentPointerDown(event, segment)}
            />
          ))}
        {routingStyle === 'catmullRom' &&
          bendPoints.map((point, index) => (
            <div
              key={index}
              className={`edge-bend-point nodrag nopan${bendPointsVisible ? '' : ' edge-bend-point-hidden'}`}
              style={{
                position: 'absolute',
                width: BEND_POINT_HANDLE_SIZE,
                height: BEND_POINT_HANDLE_SIZE,
                transform: `translate(-50%, -50%) translate(${point.x}px, ${point.y}px)`
              }}
              onPointerDown={(event) => onBendPointPointerDown(event, index)}
              onContextMenu={(event) => onBendPointContextMenu(event, index)}
            />
          ))}
      </EdgeLabels>
    </>
  )
}

export default memo(LabeledEdge)
