// The editing operations an assistant uses to build a diagram the way a person does: add an entity,
// move it, connect two elements, restyle one. Each is plain data ({ op: 'move', id, x, y }), and each
// answers with what it made or changed, so the next step can use it. A pure function from a diagram
// and a list of operations to a new diagram, so a file can run them today and the open window later
// (the live bridge must stay possible).
//
// Coordinates in operations are absolute canvas coordinates; the parent-relative form the file stores
// stays in model.ts. Where things go is the caller's decision, unless it asks `layout` to place the
// elements it names. Tags, links, notes, required tags, highlights and the legend are in annotations.ts.
import type {
  ConnectionPoint,
  ConnectionPointSide,
  DiagramEdge,
  DiagramFile,
  DiagramNode,
  LinePoint
} from '../diagram/index.ts'
import {
  CLOCKWISE_ASCENDING,
  effectivePointsForSide,
  respaceClockwise,
  sortClockwise
} from '../geometry/connectionPoints.ts'
import { CONTAINER_LABEL_SIDES, DEFAULT_CONTAINER_LABEL_SIDE } from '../nodes/containerLabel.ts'
import {
  DEFAULT_LABEL_POSITION,
  LABEL_POSITIONS,
  labelPositionOf,
  offsetFrom,
  offsetOf
} from '../stencils/labelPlacement.ts'
import {
  currentKindId,
  DEFAULT_END_OUTCOME,
  DEFAULT_END_REACH,
  DEFAULT_FLOW_POSITION,
  DEFAULT_STENCIL_KIND,
  END_OUTCOMES,
  END_REACHES,
  FLOW_POSITIONS,
  STENCIL_KINDS,
  stencilKind,
  stencilLabelOutside,
  type StencilKind
} from '../stencils/kinds.ts'
import { kindListText } from '../features/features.ts'
import { ANNOTATION_OPERATIONS, startingTags } from './annotations.ts'
import { choosePoints } from './choosePoints.ts'
import { routeEdges } from './routeEdges.ts'
import { layeredLayoutInPlace } from '../layout/layeredLayout.ts'
import { layerGapForEdges } from '../layout/labelGap.ts'
import { edgeStyleFromLegendLine, newEdgeLineEntry } from '../legend/newEdgeLine.ts'
import { STORY_OPERATIONS } from './stories.ts'
import { VISIBILITY_OPERATIONS } from './visibilitySets.ts'
import { edgeShift, nodeShifts, shiftPoints, type PlacedNode } from '../edges/carryPoints.ts'
import {
  DEFAULT_SIZE,
  EDGE_STYLE,
  ID_PATTERN,
  MAX_POINTS_PER_SIDE,
  Model,
  NODE_STYLE,
  OperationError,
  ROUTING_STYLES,
  Reader,
  SIDES,
  briefEdge,
  briefNode,
  checkedStyle,
  handlesOf,
  isNumber,
  isRecord,
  mergeStyle,
  round,
  sizeOf,
  type ApplyOptions,
  type OperationResult,
  type ProducedFile
} from './model.ts'

export {
  OperationError,
  handlesOf,
  summarizeEdge,
  summarizeNode,
  type ApplyOptions,
  type EdgeSummary,
  type NodeSummary,
  type OperationResult,
  type ProducedFile
} from './model.ts'

const KIND_IDS = kindListText(STENCIL_KINDS.map((k) => k.id))

// The space `layout` leaves between what it laid out inside a container and the container's right and
// bottom edge.
const CONTAINER_MARGIN = 30

// --- the operations

// Where a new element starts: the "x" and "y" given (absolute), or, with both left out, the origin of its
// level (a little inside its container) until `layout` places it. The answer says which are still to be
// placed (applyOperations), so a call that forgets does not leave a pile at one point unnoticed.
function startingPlace(
  model: Model,
  reader: Reader,
  id: string,
  parentOrigin: { x: number; y: number } | undefined
): { x: number; y: number } {
  if (reader.has('x') !== reader.has('y')) {
    reader.fail('give both "x" and "y", or neither: an element with no place is placed by `layout`')
  }
  if (reader.has('x')) return { x: reader.number('x'), y: reader.number('y') }
  model.unplaced.add(id)
  return parentOrigin ? { x: parentOrigin.x + 20, y: parentOrigin.y + 40 } : { x: 0, y: 0 }
}

function addNode(
  model: Model,
  reader: Reader,
  kind: 'entity' | 'container' | 'text'
): OperationResult {
  const id = model.freshId(reader, kind)
  const width = reader.positive('width') ?? DEFAULT_SIZE[kind].width
  const height = reader.positive('height') ?? DEFAULT_SIZE[kind].height
  const parent = placementParent(model, reader)
  const origin = parent ? model.origin(parent) : { x: 0, y: 0 }
  const { x, y } = startingPlace(model, reader, id, parent ? origin : undefined)
  const node: DiagramNode = {
    id,
    type: kind,
    position: { x: round(x - origin.x), y: round(y - origin.y) },
    size: { width, height },
    data: { label: reader.optionalString('label') ?? '' }
  }
  if (parent) node.parentId = parent.id
  if (reader.has('style')) {
    const style = mergeStyle(undefined, checkedStyle(reader, reader.raw('style'), NODE_STYLE))
    if (style) node.style = style
  }
  startingTags(model, reader, node)
  if (kind === 'container' && reader.has('labelPosition')) {
    applyLabelPosition(node, reader, reader.string('labelPosition'), reader.raw('offset'))
  }
  model.nodes.push(node)
  return { op: `add_${kind}`, element: briefNode(model.diagram, node) }
}

// --- behaviours (stencils, ADR 0080): a step, a decision, a start, an end

function kindOf(reader: Reader, key: string): StencilKind {
  const id = currentKindId(reader.string(key))
  const kind = STENCIL_KINDS.find((k) => k.id === id)
  if (!kind) {
    reader.fail(`"${key}": "${id}" is not a kind of behaviour (use one of ${KIND_IDS})`)
  }
  return kind
}

// Where a behaviour's label sits (small shapes only) or which side a container's label is on. As in the
// app, the default (below, top) is stored as nothing, and a label made free keeps the place it had.
function applyLabelPosition(
  node: DiagramNode,
  reader: Reader,
  position: string,
  offset: unknown
): void {
  if (node.type === 'container') {
    if (!(CONTAINER_LABEL_SIDES as readonly string[]).includes(position)) {
      reader.fail(`a container's label goes on one of ${CONTAINER_LABEL_SIDES.join(', ')}`)
    }
    if (offset !== undefined) reader.fail('"offset" is for a free label of a behaviour')
    if (position === DEFAULT_CONTAINER_LABEL_SIDE) delete node.data.labelPosition
    else node.data.labelPosition = position
    return
  }
  if (node.type !== 'stencil') {
    reader.fail(`"${node.id}" is not a behaviour or a container`)
  }
  if (!stencilLabelOutside(node.data.kind)) {
    reader.fail(
      `the label of a ${stencilKind(node.data.kind).name.toLowerCase()} sits inside it: only the small shapes (decisions, starts, ends, events) have a label position`
    )
  }
  if (!(LABEL_POSITIONS as readonly string[]).includes(position)) {
    reader.fail(`a behaviour's label goes ${LABEL_POSITIONS.join(', ')}`)
  }
  const was = labelPositionOf(node.data.labelPosition)
  let free = offsetOf(node.data.labelOffset)
  if (offset !== undefined) {
    if (position !== 'free') reader.fail('"offset" only goes with position "free"')
    free = offsetOf(offset)
    if (!free)
      reader.fail('"offset" must be {x, y}: where the label\'s centre is from the shape\'s centre')
  } else if (position === 'free' && !free) {
    const size = sizeOf(node)
    free = offsetFrom(was, { x: 0, y: 0, ...size }, { width: 70, height: 16 })
  }
  if (position === DEFAULT_LABEL_POSITION) delete node.data.labelPosition
  else node.data.labelPosition = position
  if (position === 'free' && free) node.data.labelOffset = { x: round(free.x), y: round(free.y) }
  else delete node.data.labelOffset
}

// How an end finishes and how far it reaches. The defaults (success, this path) are stored as nothing,
// as the app does; only an end has them.
function applyEnding(node: DiagramNode, reader: Reader): void {
  if (!stencilKind(node.data.kind).endsFlow) {
    reader.fail(`"${node.id}" is not an end: only an end (event-end) has an outcome and a reach`)
  }
  for (const [key, list, fallback] of [
    ['outcome', END_OUTCOMES, DEFAULT_END_OUTCOME],
    ['reach', END_REACHES, DEFAULT_END_REACH]
  ] as const) {
    if (!reader.has(key)) continue
    const value = reader.string(key)
    if (!list.some((entry) => entry.id === value)) {
      reader.fail(`"${key}": "${value}" is not one of ${list.map((entry) => entry.id).join(', ')}`)
    }
    if (value === fallback) delete node.data[key]
    else node.data[key] = value
  }
}

// Whether an event starts a flow or sits in one. The default (in the flow) is stored as nothing, as the
// app does; only the event kinds that can start a flow have it.
function applyFlowPosition(node: DiagramNode, reader: Reader, key: string): void {
  if (!stencilKind(node.data.kind).positioned) {
    reader.fail(
      `"${node.id}" cannot start a flow: only an event, a timer, a message or a human action has a position (the plain start always starts one)`
    )
  }
  const value = reader.string(key)
  if (!FLOW_POSITIONS.some((p) => p.id === value)) {
    reader.fail(`"${key}": "${value}" is not one of ${FLOW_POSITIONS.map((p) => p.id).join(', ')}`)
  }
  if (value === DEFAULT_FLOW_POSITION) delete node.data.flowPosition
  else node.data.flowPosition = value
}

function addBehaviour(model: Model, reader: Reader): OperationResult {
  const kind = reader.has('kind') ? kindOf(reader, 'kind') : stencilKind(DEFAULT_STENCIL_KIND)
  const id = model.freshId(reader, 'behaviour')
  const width = reader.positive('width') ?? kind.size.width
  const height = reader.positive('height') ?? kind.size.height
  const parent = placementParent(model, reader)
  const origin = parent ? model.origin(parent) : { x: 0, y: 0 }
  const { x, y } = startingPlace(model, reader, id, parent ? origin : undefined)
  const given = reader.optionalString('label')
  const node: DiagramNode = {
    id,
    type: 'stencil',
    position: { x: round(x - origin.x), y: round(y - origin.y) },
    size: { width, height },
    data: { label: given ?? kind.defaultLabel, kind: kind.id }
  }
  if (parent) node.parentId = parent.id
  if (reader.has('style')) {
    const style = mergeStyle(undefined, checkedStyle(reader, reader.raw('style'), NODE_STYLE))
    if (style) node.style = style
  }
  startingTags(model, reader, node)
  if (reader.has('labelPosition')) {
    applyLabelPosition(node, reader, reader.string('labelPosition'), reader.raw('offset'))
  }
  if (reader.has('outcome') || reader.has('reach')) applyEnding(node, reader)
  if (reader.has('flowPosition')) applyFlowPosition(node, reader, 'flowPosition')
  model.nodes.push(node)
  return {
    op: 'add_behaviour',
    element: {
      ...briefNode(model.diagram, node),
      kind: kind.id,
      ...(given === undefined ? { label: kind.defaultLabel } : {})
    }
  }
}

// What the app's kind change does (ADR 0080): the label and the size follow the new kind only while they
// are still the old kind's own, and a resized box keeps its centre; place, edges, link and style stay.
function setKind(model: Model, reader: Reader): OperationResult {
  const node = nodeOnly(model, reader)
  if (node.type !== 'stencil') {
    reader.fail(`"${node.id}" is not a behaviour: only a behaviour has a kind`)
  }
  const to = kindOf(reader, 'kind')
  const from = stencilKind(node.data.kind)
  if (node.data.kind !== to.id) {
    if (node.data.label === from.defaultLabel) node.data.label = to.defaultLabel
    const size = sizeOf(node)
    if (
      size.width === from.size.width &&
      size.height === from.size.height &&
      (from.size.width !== to.size.width || from.size.height !== to.size.height)
    ) {
      node.position = {
        x: round(node.position.x + (from.size.width - to.size.width) / 2),
        y: round(node.position.y + (from.size.height - to.size.height) / 2)
      }
      node.size = { ...to.size }
    }
    node.data.kind = to.id
    // Only an end has an outcome and a reach, and only an event a position in the flow.
    if (!to.endsFlow) {
      delete node.data.outcome
      delete node.data.reach
    }
    if (!to.positioned) delete node.data.flowPosition
  }
  return {
    op: 'set_behaviour_kind',
    element: { ...briefNode(model.diagram, node), kind: to.id, label: node.data.label }
  }
}

function setEnding(model: Model, reader: Reader): OperationResult {
  const node = nodeOnly(model, reader)
  if (node.type !== 'stencil') reader.fail(`"${node.id}" is not a behaviour`)
  if (!reader.has('outcome') && !reader.has('reach')) {
    reader.fail('give an "outcome", a "reach" or both')
  }
  applyEnding(node, reader)
  return {
    op: 'set_behaviour_ending',
    element: {
      id: node.id,
      outcome: node.data.outcome ?? DEFAULT_END_OUTCOME,
      reach: node.data.reach ?? DEFAULT_END_REACH
    }
  }
}

function setPosition(model: Model, reader: Reader): OperationResult {
  const node = nodeOnly(model, reader)
  if (node.type !== 'stencil') reader.fail(`"${node.id}" is not a behaviour`)
  applyFlowPosition(node, reader, 'position')
  return {
    op: 'set_behaviour_position',
    element: { id: node.id, position: node.data.flowPosition ?? DEFAULT_FLOW_POSITION }
  }
}

function setLabelPosition(model: Model, reader: Reader): OperationResult {
  const node = nodeOnly(model, reader)
  applyLabelPosition(node, reader, reader.string('position'), reader.raw('offset'))
  const position = node.data.labelPosition
  return {
    op: 'set_label_position',
    element: {
      id: node.id,
      position:
        position ??
        (node.type === 'container' ? DEFAULT_CONTAINER_LABEL_SIDE : DEFAULT_LABEL_POSITION),
      ...(node.data.labelOffset ? { offset: node.data.labelOffset } : {})
    }
  }
}

function placementParent(model: Model, reader: Reader): DiagramNode | undefined {
  const id = reader.optionalString('parent')
  if (id === undefined) return undefined
  const parent = model.node(id)
  if (!parent) reader.fail(`parent "${id}" does not exist`)
  if (parent.type !== 'container') reader.fail(`parent "${id}" is not a container`)
  return parent
}

function addLine(model: Model, reader: Reader): OperationResult {
  const raw = reader.raw('points')
  if (!Array.isArray(raw) || raw.length < 2) reader.fail('"points" needs at least two points')
  const points: LinePoint[] = raw.map((p: unknown, i: number) => {
    if (!isRecord(p) || !isNumber(p.x) || !isNumber(p.y))
      reader.fail(`point ${i + 1} needs numeric x and y`)
    if (p.gravity !== undefined && !isNumber(p.gravity))
      reader.fail(`point ${i + 1}: gravity must be a number`)
    return isNumber(p.gravity) ? { x: p.x, y: p.y, gravity: p.gravity } : { x: p.x, y: p.y }
  })
  const id = model.freshId(reader, 'line')
  const parent = placementParent(model, reader)
  const origin = parent ? model.origin(parent) : { x: 0, y: 0 }
  const minX = Math.min(...points.map((p) => p.x))
  const minY = Math.min(...points.map((p) => p.y))
  const maxX = Math.max(...points.map((p) => p.x))
  const maxY = Math.max(...points.map((p) => p.y))
  const node: DiagramNode = {
    id,
    type: 'line',
    position: { x: round(minX - origin.x), y: round(minY - origin.y) },
    size: { width: Math.max(round(maxX - minX), 1), height: Math.max(round(maxY - minY), 1) },
    data: {
      label: '',
      points: points.map((p) => ({ ...p, x: round(p.x - minX), y: round(p.y - minY) }))
    }
  }
  if (parent) node.parentId = parent.id
  if (reader.has('style')) {
    const style = mergeStyle(undefined, checkedStyle(reader, reader.raw('style'), NODE_STYLE))
    if (style) node.style = style
  }
  model.nodes.push(node)
  return { op: 'add_line', element: briefNode(model.diagram, node) }
}

function connectable(model: Model, reader: Reader, key: string): DiagramNode {
  const id = reader.string(key)
  const node = model.node(id)
  if (!node) reader.fail(`"${key}": "${id}" is not an element of this diagram`)
  if (node.type === 'text' || node.type === 'line') {
    reader.fail(`"${key}": "${id}" is a ${node.type}, which edges cannot join`)
  }
  return node
}

// The side of `a` that faces `b`, and the side of `b` that faces `a`, by where their centres are.
function facingSides(
  model: Model,
  a: DiagramNode,
  b: DiagramNode
): [ConnectionPointSide, ConnectionPointSide] {
  const oa = model.origin(a)
  const ob = model.origin(b)
  const sa = sizeOf(a)
  const sb = sizeOf(b)
  const dx = ob.x + sb.width / 2 - (oa.x + sa.width / 2)
  const dy = ob.y + sb.height / 2 - (oa.y + sa.height / 2)
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? ['right', 'left'] : ['left', 'right']
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom']
}

// The point on a side nearest its middle, as an id.
function middleHandle(node: DiagramNode, side: ConnectionPointSide): string {
  const points = effectivePointsForSide(node.connectionPoints ?? [], side)
  const best = [...points].sort((p, q) => Math.abs(p.offset - 0.5) - Math.abs(q.offset - 0.5))[0]
  return best ? best.id : side
}

// The handle value that means "no point named": the end is attached automatically.
const AUTO = 'auto'

function connect(model: Model, reader: Reader): OperationResult {
  const from = connectable(model, reader, 'from')
  const to = connectable(model, reader, 'to')
  if (from.id === to.id) reader.fail('an edge needs two different elements')
  const [fromSide, toSide] = facingSides(model, from, to)
  // "auto" names no point: the app attaches that end by itself and follows the element as it moves.
  const givenFrom = reader.optionalString('fromHandle')
  const givenTo = reader.optionalString('toHandle')
  const sourceHandle = givenFrom === AUTO ? undefined : (givenFrom ?? middleHandle(from, fromSide))
  const targetHandle = givenTo === AUTO ? undefined : (givenTo ?? middleHandle(to, toSide))
  if (sourceHandle !== undefined && !handlesOf(from).includes(sourceHandle)) {
    reader.fail(
      `"fromHandle": "${sourceHandle}" is not a connection point of "${from.id}" (it has ${handlesOf(from).join(', ')})`
    )
  }
  if (targetHandle !== undefined && !handlesOf(to).includes(targetHandle)) {
    reader.fail(
      `"toHandle": "${targetHandle}" is not a connection point of "${to.id}" (it has ${handlesOf(to).join(', ')})`
    )
  }
  const id = model.freshId(reader, 'edge')
  const edge: DiagramEdge = {
    id,
    type: 'labeled',
    source: from.id,
    target: to.id,
    ...(sourceHandle !== undefined ? { sourceHandle } : {}),
    ...(targetHandle !== undefined ? { targetHandle } : {})
  }
  const label = reader.optionalString('label')
  if (label) edge.label = label
  if (reader.has('style')) {
    const style = mergeStyle(undefined, checkedStyle(reader, reader.raw('style'), EDGE_STYLE))
    if (style) edge.style = style
  } else {
    // An edge with no style of its own takes the look of the diagram's line for new edges,
    // as one drawn by a person does. The colour is the one the legend shows, stored as it is.
    const line = newEdgeLineEntry(model.diagram.legend)
    if (line) {
      const style = edgeStyleFromLegendLine(line, line.color)
      if (Object.keys(style).length > 0) edge.style = style as DiagramEdge['style']
    }
  }
  startingTags(model, reader, edge)
  model.edges.push(edge)
  return { op: 'connect', element: briefEdge(edge) }
}

// Moves an edge's ends to other connection points of the same two elements: it keeps its id, label, tags
// and style, which removing and connecting again would not.
function setEdgeHandles(model: Model, reader: Reader): OperationResult {
  const id = reader.string('id')
  const edge = model.edge(id)
  if (!edge) reader.fail(`"${id}" is not an edge of this diagram`)
  if (!reader.has('fromHandle') && !reader.has('toHandle')) {
    reader.fail('give "fromHandle" or "toHandle" (or both): the connection point to use')
  }
  for (const [key, nodeId] of [
    ['fromHandle', edge.source],
    ['toHandle', edge.target]
  ] as const) {
    if (!reader.has(key)) continue
    const handle = reader.string(key)
    if (handle === AUTO) {
      if (key === 'fromHandle') delete edge.sourceHandle
      else delete edge.targetHandle
      continue
    }
    const node = model.node(nodeId)
    if (!node || !handlesOf(node).includes(handle)) {
      reader.fail(
        `"${key}": "${handle}" is not a connection point of "${nodeId}" (it has ${node ? handlesOf(node).join(', ') : 'none'})`
      )
    }
    if (key === 'fromHandle') edge.sourceHandle = handle
    else edge.targetHandle = handle
  }
  return { op: 'set_edge_handles', element: briefEdge(edge) }
}

function addConnectionPoint(model: Model, reader: Reader): OperationResult {
  const node = connectable(model, reader, 'id')
  const side = reader.string('side')
  if (!SIDES.includes(side as ConnectionPointSide))
    reader.fail('"side" must be top, right, bottom or left')
  const offset = reader.number('offset')
  if (offset < 0 || offset > 1)
    reader.fail('"offset" must be between 0 (start of the side) and 1 (end)')
  const stored: ConnectionPoint[] = [...(node.connectionPoints ?? [])]
  // A side with nothing stored has one implicit, centred point named after the side; edges may use
  // it. The side's points are always evenly spaced, as in the app (ADR 0175): `offset` only says
  // where in the order along the side the new point goes, never where it sits.
  const onSide = sortClockwise(
    effectivePointsForSide(stored, side as ConnectionPointSide),
    side as ConnectionPointSide
  )
  if (onSide.length >= MAX_POINTS_PER_SIDE) {
    reader.fail(`a side holds at most ${MAX_POINTS_PER_SIDE} connection points`)
  }
  const taken = new Set([...stored.map((p) => p.id), ...onSide.map((p) => p.id), ...SIDES, AUTO])
  let pointId = reader.optionalString('pointId')
  if (pointId !== undefined) {
    if (!ID_PATTERN.test(pointId) || taken.has(pointId))
      reader.fail(`"${pointId}" is not a free point id on this element`)
  } else {
    let n = 1
    while (taken.has(`cp-${n}`)) n += 1
    pointId = `cp-${n}`
  }
  const sideName = side as ConnectionPointSide
  const ascending = CLOCKWISE_ASCENDING[sideName]
  let at = onSide.findIndex((p) => (ascending ? offset < p.offset : offset > p.offset))
  if (at < 0) at = onSide.length
  const added = { id: pointId, side: sideName, offset }
  const respaced = respaceClockwise([...onSide.slice(0, at), added, ...onSide.slice(at)], sideName)
  node.connectionPoints = [...stored.filter((p) => p.side !== sideName), ...respaced]
  return { op: 'add_connection_point', element: { id: node.id }, pointId }
}

function anyElement(model: Model, reader: Reader, key = 'id'): DiagramNode | DiagramEdge {
  const id = reader.string(key)
  const found = model.node(id) ?? model.edge(id)
  if (!found) reader.fail(`"${id}" is not an element of this diagram`)
  return found
}

function nodeOnly(model: Model, reader: Reader): DiagramNode {
  const id = reader.string('id')
  const node = model.node(id)
  if (!node) reader.fail(`"${id}" is not an element of this diagram`)
  return node
}

function setParentAndKeepPlace(
  model: Model,
  node: DiagramNode,
  parent: DiagramNode | undefined
): void {
  const origin = model.origin(node)
  const parentOrigin = parent ? model.origin(parent) : { x: 0, y: 0 }
  if (parent) node.parentId = parent.id
  else delete node.parentId
  node.position = { x: round(origin.x - parentOrigin.x), y: round(origin.y - parentOrigin.y) }
}

// The points of an edge whose two ends moved by the same amount go with them: moving a
// container takes the edges between its children along, so a loop round an element stays round it.
function carryEdgePoints(model: Model, before: PlacedNode[]): void {
  const shifts = nodeShifts(before, placedNodes(model))
  if (shifts.size === 0) return
  for (const edge of model.edges) {
    if (!edge.points?.length) continue
    const by = edgeShift(shifts, edge.source, edge.target)
    if (by)
      edge.points = shiftPoints(edge.points, by).map((p) => ({
        ...p,
        x: round(p.x),
        y: round(p.y)
      }))
  }
}

function placedNodes(model: Model): PlacedNode[] {
  return model.nodes.map((n) => ({
    id: n.id,
    position: { ...n.position },
    ...(n.parentId === undefined ? {} : { parentId: n.parentId }),
    ...(n.size ? { width: n.size.width, height: n.size.height } : {})
  }))
}

function move(model: Model, reader: Reader): OperationResult {
  const node = nodeOnly(model, reader)
  const x = reader.number('x')
  const y = reader.number('y')
  const parent = model.parentOf(node)
  const origin = parent ? model.origin(parent) : { x: 0, y: 0 }
  const before = placedNodes(model)
  model.unplaced.delete(node.id)
  node.position = { x: round(x - origin.x), y: round(y - origin.y) }
  carryEdgePoints(model, before)
  return { op: 'move', element: briefNode(model.diagram, node) }
}

function resize(model: Model, reader: Reader): OperationResult {
  const node = nodeOnly(model, reader)
  if (node.type === 'line') reader.fail('a line is sized by its points; add a new line instead')
  const width = reader.positive('width')
  const height = reader.positive('height')
  if (width === undefined && height === undefined) reader.fail('give "width", "height" or both')
  const size = sizeOf(node)
  node.size = { width: width ?? size.width, height: height ?? size.height }
  return { op: 'resize', element: briefNode(model.diagram, node) }
}

function setLabel(model: Model, reader: Reader): OperationResult {
  const target = anyElement(model, reader)
  const label = reader.string('label')
  if ('source' in target) {
    if (label) target.label = label
    else delete target.label
    return { op: 'set_label', element: { id: target.id } }
  }
  target.data.label = label
  return { op: 'set_label', element: { id: target.id } }
}

function setStyle(model: Model, reader: Reader): OperationResult {
  const target = anyElement(model, reader)
  const isEdge = 'source' in target
  const change = checkedStyle(reader, reader.raw('style'), isEdge ? EDGE_STYLE : NODE_STYLE)
  const next = mergeStyle(target.style, change)
  if (next) target.style = next as never
  else delete target.style
  return {
    op: 'set_style',
    element: { id: target.id }
  }
}

function reparent(model: Model, reader: Reader): OperationResult {
  const node = nodeOnly(model, reader)
  const raw = reader.raw('parent')
  let parent: DiagramNode | undefined
  if (raw !== null) {
    const id = reader.string('parent')
    parent = model.node(id)
    if (!parent) reader.fail(`parent "${id}" does not exist`)
    if (parent.type !== 'container') reader.fail(`parent "${id}" is not a container`)
    if (parent.id === node.id || model.isDescendant(parent, node.id)) {
      reader.fail('an element cannot go inside itself or something inside it')
    }
  }
  setParentAndKeepPlace(model, node, parent)
  // A parent must come before its children in the file: move the element and what is inside it to
  // the end, after every possible parent.
  if (parent) {
    const subtree = model.nodes.filter((n) => n.id === node.id || model.isDescendant(n, node.id))
    const ids = new Set(subtree.map((n) => n.id))
    const rest = model.nodes.filter((n) => !ids.has(n.id))
    model.nodes.length = 0
    model.nodes.push(...rest, ...subtree)
  }
  return { op: 'reparent', element: briefNode(model.diagram, node) }
}

// Replaces an edge's manual routing points; an empty list clears them. The points only shape the path
// under catmullRom, step and smoothstep routing (docs/file-format.md), so say so when they would be ignored.
const POINT_ROUTING = ['catmullRom', 'step', 'smoothstep']

function setEdgePoints(model: Model, reader: Reader): OperationResult {
  const id = reader.string('id')
  const edge = model.edge(id)
  if (!edge) reader.fail(`"${id}" is not an edge of this diagram`)
  const raw = reader.raw('points')
  if (!Array.isArray(raw))
    reader.fail('"points" must be a list of {x, y, gravity?} (empty clears them)')
  const points: LinePoint[] = raw.map((p: unknown, i: number) => {
    if (!isRecord(p) || !isNumber(p.x) || !isNumber(p.y))
      reader.fail(`point ${i + 1} needs numeric x and y`)
    if (p.gravity !== undefined && !isNumber(p.gravity))
      reader.fail(`point ${i + 1}: gravity must be a number`)
    return isNumber(p.gravity)
      ? { x: round(p.x), y: round(p.y), gravity: p.gravity }
      : { x: round(p.x), y: round(p.y) }
  })
  if (points.length > 0) edge.points = points
  else delete edge.points
  if (reader.has('routing')) {
    const routing = reader.string('routing')
    if (!ROUTING_STYLES.includes(routing))
      reader.fail(`"routing" must be one of ${ROUTING_STYLES.join(', ')}`)
    edge.style = { ...edge.style, routingStyle: routing as never }
  }
  const routing = edge.style?.routingStyle
  const result: OperationResult = {
    op: 'set_edge_points',
    element: { id: edge.id, points: points.length, ...(routing ? { routing } : {}) }
  }
  if (points.length > 0 && !(routing && POINT_ROUTING.includes(routing))) {
    result.notices = [
      `the points are stored but ignored while the edge is routed ${routing ?? 'as a plain curve'}; pass routing: "smoothstep", "step" or "catmullRom"`
    ]
  }
  return result
}

// Gives edges a right-angled route around the elements (ADR 0138): the ones named, or else the ones the
// layout check reports as over an element or crossing another edge. Each routed edge gets bend points and
// the "step" routing; one that cannot be routed is left as it was and named in the answer. Unless told to
// keep them, the routed edges also move to a connection point of their own on the side facing their other
// end (ADR 0138).
function routeEdgesOperation(model: Model, reader: Reader): OperationResult {
  let ids: string[] | undefined
  if (reader.has('ids')) {
    const raw = reader.raw('ids')
    if (!Array.isArray(raw) || !raw.every((id) => typeof id === 'string')) {
      reader.fail('"ids" must be a list of edge ids')
    }
    for (const id of raw as string[]) {
      if (!model.edge(id)) reader.fail(`"${id}" is not an edge of this diagram`)
    }
    ids = raw as string[]
  }
  const mode = reader.optionalString('connectionPoints') ?? 'choose'
  if (mode !== 'choose' && mode !== 'keep') {
    reader.fail('"connectionPoints" must be "choose" (the default) or "keep"')
  }
  const {
    routed,
    failed,
    nodePoints,
    handles,
    notices: more
  } = routeEdges(model.diagram, ids, {
    choosePoints: mode === 'choose'
  })
  for (const [nodeId, points] of nodePoints ?? []) {
    const node = model.node(nodeId)
    if (!node) continue
    if (points.length > 0) node.connectionPoints = points
    else delete node.connectionPoints
  }
  for (const [id, handle] of handles ?? []) {
    const edge = model.edge(id)
    if (!edge) continue
    if (handle.sourceHandle) edge.sourceHandle = handle.sourceHandle
    if (handle.targetHandle) edge.targetHandle = handle.targetHandle
    // Its old route fits the old points, not these.
    if (!routed.has(id)) delete edge.points
  }
  for (const [id, points] of routed) {
    const edge = model.edge(id)
    if (!edge) continue
    if (points.length > 0) edge.points = points
    else delete edge.points
    edge.style = { ...edge.style, routingStyle: 'step' }
  }
  const notices = [
    ...[...failed].map(([id, why]) => `edge ${id} was not routed: ${why}`),
    ...(more ?? [])
  ]
  return {
    op: 'route_edges',
    routed: [...routed.keys()],
    ...(handles && handles.size > 0 ? { movedToOtherPoints: [...handles.keys()] } : {}),
    ...(notices.length > 0 ? { notices } : {})
  }
}

// Places elements in layers that follow the edges between them (layeredLayout), so a bulk-made diagram
// needs no coordinates from the caller: the elements named in "ids", or with `all: true` everything at one
// level (the top, or inside the container "parent"). They must be siblings, and the set stays where its
// top-left corner was. A container goes as one block and takes what is inside it along, and an edge to
// something inside it counts as an edge to the container. An element no edge joins to another of the set
// stays where it is. The edges whose ends moved differently are put on connection points of their own on
// the sides that now face, as `route_edges` chooses them, and lose the bend points that no longer fit.
function layout(model: Model, reader: Reader): OperationResult {
  if (reader.has('all') === reader.has('ids')) {
    reader.fail('give either "ids" (a list of element ids) or "all": true')
  }
  const direction = reader.optionalString('direction') ?? 'down'
  if (direction !== 'down' && direction !== 'right') {
    reader.fail('"direction" must be "down" (the default) or "right"')
  }
  const spacing = (key: string): number | undefined => {
    const value = reader.optionalNumber(key)
    if (value !== undefined && (value < 0 || value > 1000))
      reader.fail(`"${key}" must be 0 to 1000`)
    return value
  }
  const gap = spacing('gap')
  const layerGap = spacing('layerGap')
  const nodes: DiagramNode[] = []
  if (reader.has('all')) {
    if (reader.raw('all') !== true) reader.fail('"all" is true, or leave it out and give "ids"')
    const parent = placementParent(model, reader)
    nodes.push(...model.nodes.filter((n) => n.parentId === parent?.id && n.type !== 'line'))
    if (nodes.length === 0) reader.fail('there is nothing at that level to lay out')
  } else {
    if (reader.has('parent')) reader.fail('"parent" goes with "all": true')
    const raw = reader.raw('ids')
    if (!Array.isArray(raw) || raw.length === 0 || !raw.every((id) => typeof id === 'string')) {
      reader.fail('"ids" must be a list of element ids, at least one')
    }
    for (const id of new Set(raw as string[])) {
      const node = model.node(id)
      if (!node) {
        reader.fail(
          model.edge(id)
            ? `"${id}" is an edge, and an edge is not placed (route_edges routes it)`
            : `"${id}" is not an element of this diagram`
        )
      }
      if (node.type === 'line') reader.fail(`"${id}" is a line, which is placed by its points`)
      nodes.push(node)
    }
  }
  if (nodes.some((n) => n.parentId !== nodes[0].parentId)) {
    reader.fail(
      "the elements are not all at one level: name the ones that share a parent (or all sit at the top), and lay out each container's contents in a call of its own"
    )
  }
  // An end of an edge counts as the named element it is, or the named container it is inside.
  const named = new Set(nodes.map((n) => n.id))
  const topOf = (id: string): string | undefined => {
    for (let at = model.node(id), hops = 0; at && hops < 200; at = model.parentOf(at), hops += 1) {
      if (named.has(at.id)) return at.id
    }
    return undefined
  }
  const among = model.edges.flatMap((edge) => {
    const from = topOf(edge.source)
    const to = topOf(edge.target)
    return from !== undefined && to !== undefined && from !== to ? [{ edge, from, to }] : []
  })
  const edgesAmong = among.map((a) => a.edge)
  const spots = layeredLayoutInPlace(
    nodes.map((n) => ({ id: n.id, ...model.origin(n), ...sizeOf(n) })),
    among.map((a) => ({ from: a.from, to: a.to })),
    {
      direction,
      gap,
      layerGap: layerGap ?? layerGapForEdges(edgesAmong, direction),
      satelliteGap: layerGapForEdges(edgesAmong, direction === 'right' ? 'down' : 'right')
    }
  )
  const parent = model.parentOf(nodes[0])
  const parentOrigin = parent ? model.origin(parent) : { x: 0, y: 0 }
  const before = placedNodes(model)
  for (const node of nodes) {
    const spot = spots.get(node.id)
    if (!spot) continue
    node.position = { x: round(spot.x - parentOrigin.x), y: round(spot.y - parentOrigin.y) }
    model.unplaced.delete(node.id)
  }
  // What is laid out inside a container must stay inside it: the container grows (never shrinks) to
  // keep a margin to its right and bottom edge, as a person would stretch it.
  if (parent) {
    const size = sizeOf(parent)
    let right = 0
    let bottom = 0
    for (const child of model.nodes.filter((n) => n.parentId === parent.id)) {
      const at = model.origin(child)
      const extent = sizeOf(child)
      right = Math.max(right, at.x + extent.width - parentOrigin.x)
      bottom = Math.max(bottom, at.y + extent.height - parentOrigin.y)
    }
    parent.size = {
      width: Math.max(size.width, round(right + CONTAINER_MARGIN)),
      height: Math.max(size.height, round(bottom + CONTAINER_MARGIN))
    }
  }
  const shifts = nodeShifts(before, placedNodes(model))
  // The edges whose two ends did not move alike meet their elements on other sides now: they are put on
  // points of their own on the sides that face, and their bend points, which fit the old places, go.
  const reattach = new Set<string>()
  for (const edge of model.edges) {
    if (!shifts.has(edge.source) && !shifts.has(edge.target)) continue
    if (!edgeShift(shifts, edge.source, edge.target)) reattach.add(edge.id)
  }
  const dropped: string[] = []
  for (const id of reattach) {
    const edge = model.edge(id) as DiagramEdge
    if (edge.points?.length) {
      delete edge.points
      dropped.push(id)
    }
  }
  const stripped = JSON.parse(JSON.stringify(model.diagram)) as DiagramFile
  for (const edge of stripped.edges) {
    if (!reattach.has(edge.id)) continue
    delete edge.sourceHandle
    delete edge.targetHandle
  }
  const plan = choosePoints(
    stripped,
    reattach,
    model.diagram.maxConnectionPointsPerSide ?? MAX_POINTS_PER_SIDE
  )
  for (const chosen of plan.diagram.nodes) {
    const mine = model.node(chosen.id)
    if (!mine) continue
    if (chosen.connectionPoints?.length) mine.connectionPoints = chosen.connectionPoints
    else delete mine.connectionPoints
  }
  for (const chosen of plan.diagram.edges) {
    const mine = model.edge(chosen.id)
    if (!mine || !reattach.has(chosen.id)) continue
    if (chosen.sourceHandle) mine.sourceHandle = chosen.sourceHandle
    else delete mine.sourceHandle
    if (chosen.targetHandle) mine.targetHandle = chosen.targetHandle
    else delete mine.targetHandle
  }
  carryEdgePoints(model, before)
  const notices = [
    ...(dropped.length > 0
      ? [
          `${dropped.length} edge${dropped.length === 1 ? '' : 's'} lost the bend points that no longer fit (${dropped.join(', ')}): route_edges routes them again`
        ]
      : []),
    ...plan.notices
  ]
  return {
    op: 'layout',
    placed: nodes.map((n) => briefNode(model.diagram, n)),
    ...(notices.length > 0 ? { notices } : {})
  }
}

function remove(model: Model, reader: Reader): OperationResult {
  const id = reader.string('id')
  const edge = model.edge(id)
  if (edge) {
    model.edges.splice(model.edges.indexOf(edge), 1)
    return { op: 'remove', removed: [id] }
  }
  const node = model.node(id)
  if (!node) reader.fail(`"${id}" is not an element of this diagram`)
  // As in the editor, what was inside a removed container moves up a level and keeps its place.
  const grandparent = model.parentOf(node)
  for (const child of model.nodes.filter((n) => n.parentId === node.id)) {
    setParentAndKeepPlace(model, child, grandparent)
  }
  const removed = [id]
  for (const e of [...model.edges]) {
    if (e.source === id || e.target === id) {
      model.edges.splice(model.edges.indexOf(e), 1)
      removed.push(e.id)
    }
  }
  model.nodes.splice(model.nodes.indexOf(node), 1)
  return { op: 'remove', removed }
}

// Locks or unlocks elements as the editor's lock does: a block on drag, resize, rotate and an accidental
// delete, and nothing more (docs/file-format.md, `locked`). The lock does not cascade, so a container's
// own lock leaves what is inside it free; `inside: true` takes in everything inside the named containers,
// at any depth, which is what locking a lane or a boundary means. An edge has no lock.
function setLocked(model: Model, reader: Reader): OperationResult {
  if (reader.has('id') === reader.has('ids'))
    reader.fail('give either "ids" (a list of element ids) or "id", not both')
  const raw = reader.has('ids') ? reader.raw('ids') : [reader.raw('id')]
  if (!Array.isArray(raw) || raw.length === 0 || !raw.every((id) => typeof id === 'string')) {
    reader.fail('"ids" must be a list of element ids, at least one')
  }
  const locked = reader.raw('locked')
  if (typeof locked !== 'boolean') reader.fail('"locked" must be true or false')
  const inside = reader.raw('inside')
  if (inside !== undefined && typeof inside !== 'boolean')
    reader.fail('"inside" must be true or false')
  const targets = new Set<DiagramNode>()
  for (const id of new Set(raw as string[])) {
    const node = model.node(id)
    if (!node) {
      reader.fail(
        model.edge(id)
          ? `"${id}" is an edge, and an edge has no lock`
          : `"${id}" is not an element of this diagram`
      )
    }
    targets.add(node)
    if (inside === true) {
      for (const inner of model.nodes) {
        if (inner !== node && isInside(model, inner, node)) targets.add(inner)
      }
    }
  }
  const changed: string[] = []
  for (const node of targets) {
    if ((node.locked === true) === locked) continue
    if (locked) node.locked = true
    else delete node.locked
    changed.push(node.id)
  }
  return { op: 'set_locked', locked, changed }
}

function isInside(model: Model, node: DiagramNode, container: DiagramNode): boolean {
  for (let up = model.parentOf(node); up; up = model.parentOf(up)) {
    if (up === container) return true
  }
  return false
}

const OPERATIONS: Record<string, (model: Model, reader: Reader) => OperationResult> = {
  add_entity: (m, r) => addNode(m, r, 'entity'),
  add_container: (m, r) => addNode(m, r, 'container'),
  add_text: (m, r) => addNode(m, r, 'text'),
  add_behaviour: addBehaviour,
  set_behaviour_kind: setKind,
  set_behaviour_ending: setEnding,
  set_behaviour_position: setPosition,
  set_label_position: setLabelPosition,
  add_line: addLine,
  add_connection_point: addConnectionPoint,
  connect,
  move,
  resize,
  set_label: setLabel,
  set_style: setStyle,
  reparent,
  remove,
  set_locked: setLocked,
  set_edge_points: setEdgePoints,
  set_edge_handles: setEdgeHandles,
  layout,
  route_edges: routeEdgesOperation,
  ...ANNOTATION_OPERATIONS,
  ...VISIBILITY_OPERATIONS,
  ...STORY_OPERATIONS
}

export const OPERATION_NAMES: readonly string[] = Object.keys(OPERATIONS)

// Runs the operations in order on a copy of the diagram. If one fails, nothing is applied and the error
// names it (OperationError.index), so a batch is all or nothing.
export function applyOperations(
  diagram: DiagramFile,
  operations: readonly unknown[],
  options: ApplyOptions
): { diagram: DiagramFile; results: OperationResult[]; files: ProducedFile[] } {
  const copy = JSON.parse(JSON.stringify(diagram)) as DiagramFile
  const model = new Model(copy, options)
  const results: OperationResult[] = []
  operations.forEach((raw, index) => {
    if (!isRecord(raw) || typeof raw.op !== 'string') {
      throw new OperationError(
        index,
        `each operation is an object with an "op" (one of ${OPERATION_NAMES.join(', ')})`
      )
    }
    const run = OPERATIONS[raw.op]
    if (!run) {
      throw new OperationError(
        index,
        `unknown op "${raw.op}" (use one of ${OPERATION_NAMES.join(', ')})`
      )
    }
    const handles = model.handles.size
    const result = run(model, new Reader(index, raw, model.handles))
    if (model.handles.size > handles) result.as = raw.as as string
    results.push(result)
  })
  // An element made without an x and a y that nothing placed: say so in the answer, once.
  if (model.unplaced.size > 0 && results.length > 0) {
    const n = model.unplaced.size
    const last = results[results.length - 1]
    last.notices = [
      ...(last.notices ?? []),
      `${n} element${n === 1 ? ' was' : 's were'} made without x and y and still sit${n === 1 ? 's' : ''} at the origin of their level: lay ${n === 1 ? 'it' : 'them'} out with {"op": "layout", "all": true}, or give each a place with move`
    ]
  }
  return { diagram: copy, results, files: model.files }
}
