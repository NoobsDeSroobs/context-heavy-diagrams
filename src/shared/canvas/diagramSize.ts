import { knownAnimation } from '../styling/edgeAnimation.ts'

// How big a diagram is, counted the way the canvas counts it for the limit at which it draws only the
// window (renderer/canvas/culling.ts), so the number in Diagnostics and the canvas's own cannot differ.
// It takes the shapes React Flow holds and the shapes of the file alike: only what is read is named.

export interface SizedNode {
  type?: string
  hidden?: boolean
  data?: {
    notes?: unknown
    linkedDiagram?: unknown
    icons?: unknown
    references?: unknown
  }
}

export interface SizedEdge {
  hidden?: boolean
  data?: { points?: unknown; style?: { animation?: unknown } }
}

export interface DiagramSize {
  // What the canvas counts: the nodes and edges a visibility set does not hide.
  elements: number
  // Hidden by a visibility set, so neither drawn nor counted.
  hidden: number
  // The parts of `elements`.
  entities: number
  containers: number
  texts: number
  lines: number
  stencils: number
  // A node type this version does not know.
  otherNodes: number
  edges: number
  // What costs more to draw or to keep, among the elements that are counted.
  edgesWithBendPoints: number
  animatedEdges: number
  withNotes: number
  withLinks: number
  withIcons: number
  withReferences: number
}

const nonEmptyString = (value: unknown): boolean => typeof value === 'string' && value !== ''
const nonEmptyList = (value: unknown): boolean => Array.isArray(value) && value.length > 0
const nonEmptyObject = (value: unknown): boolean =>
  typeof value === 'object' && value !== null && Object.keys(value).length > 0

export function diagramSize(nodes: readonly SizedNode[], edges: readonly SizedEdge[]): DiagramSize {
  const size: DiagramSize = {
    elements: 0,
    hidden: 0,
    entities: 0,
    containers: 0,
    texts: 0,
    lines: 0,
    stencils: 0,
    otherNodes: 0,
    edges: 0,
    edgesWithBendPoints: 0,
    animatedEdges: 0,
    withNotes: 0,
    withLinks: 0,
    withIcons: 0,
    withReferences: 0
  }
  for (const node of nodes) {
    if (node.hidden) {
      size.hidden++
      continue
    }
    size.elements++
    switch (node.type) {
      case 'entity':
        size.entities++
        break
      case 'container':
        size.containers++
        break
      case 'text':
        size.texts++
        break
      case 'line':
        size.lines++
        break
      case 'stencil':
        size.stencils++
        break
      default:
        size.otherNodes++
    }
    if (nonEmptyString(node.data?.notes)) size.withNotes++
    if (nonEmptyString(node.data?.linkedDiagram)) size.withLinks++
    if (nonEmptyObject(node.data?.icons)) size.withIcons++
    if (nonEmptyList(node.data?.references)) size.withReferences++
  }
  for (const edge of edges) {
    if (edge.hidden) {
      size.hidden++
      continue
    }
    size.elements++
    size.edges++
    if (nonEmptyList(edge.data?.points)) size.edgesWithBendPoints++
    if (knownAnimation(edge.data?.style?.animation)) size.animatedEdges++
  }
  return size
}
