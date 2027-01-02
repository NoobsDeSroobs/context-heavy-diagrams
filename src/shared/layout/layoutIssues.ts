// What is wrong with the layout of a diagram, said once for the app's Diagnostics and for what an
// assistant is answered. Read-only, and taking a diagram rather than a file, so the open window can
// be checked from its live state. The label geometry is labelClearance.ts, the edges edgeIssues.ts.
import type { DiagramFile, DiagramNode } from '../diagram/index.ts'
import { hiddenLabels } from './labelClearance.ts'
import { edgeIssues, type EdgeIssue } from './edgeIssues.ts'
import { containerLabelSideOf } from '../nodes/containerLabel.ts'
import { stencilLabelInsets, stencilLabelOutside } from '../stencils/kinds.ts'
import { LINE_HEIGHT_EM, measureText, wrapText, type FontSpec } from '../drawing/textLayout.ts'
import { NODE_STYLE_DEFAULTS, styledNodeType } from '../styling/styleDefaults.ts'

export interface LayoutIssue {
  kind: 'label-room' | 'label-overflow' | 'overlap' | 'outside-container' | EdgeIssue['kind']
  message: string
  ids: string[]
}

// `forPerson` words the messages without ids, for a reader who sees the canvas.
export interface LayoutIssueOptions {
  forPerson?: boolean
}

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

function originOf(byId: Map<string, DiagramNode>, node: DiagramNode): { x: number; y: number } {
  let x = node.position.x
  let y = node.position.y
  for (
    let p = byId.get(node.parentId ?? ''), hops = 0;
    p && hops < 200;
    p = byId.get(p.parentId ?? ''), hops += 1
  ) {
    x += p.position.x
    y += p.position.y
  }
  return { x, y }
}

export function layoutIssues(
  diagram: DiagramFile,
  diagramFont?: string,
  { forPerson = false }: LayoutIssueOptions = {}
): LayoutIssue[] {
  const issues: LayoutIssue[] = []
  const byId = new Map(diagram.nodes.map((n) => [n.id, n]))
  const rectOf = (n: DiagramNode): Rect => {
    const o = originOf(byId, n)
    return { x: o.x, y: o.y, width: n.size?.width ?? 0, height: n.size?.height ?? 0 }
  }
  const label = (n: DiagramNode): string => n.data.label || (forPerson ? 'unnamed' : n.id)
  const named = (n: DiagramNode): string => `"${label(n)}"` + (forPerson ? '' : ` (${n.id})`)

  const hiddenList = hiddenLabels(diagram.nodes, diagram.edges, diagramFont)
  for (const hidden of hiddenList) {
    issues.push({
      kind: 'label-room',
      message: forPerson
        ? `the label "${hidden.label}" between ${named(byId.get(hidden.sourceId)!)} and ${named(byId.get(hidden.targetId)!)} needs about ${hidden.needed}px of room and has ${Math.round(hidden.gap)}px`
        : `edge ${hidden.edgeId} ("${hidden.label}") has ${Math.round(hidden.gap)}px between ${hidden.sourceId} and ${hidden.targetId}, but its label needs about ${hidden.needed}px`,
      ids: [hidden.edgeId, hidden.sourceId, hidden.targetId]
    })
  }

  const solid = diagram.nodes.filter((n) => n.type !== 'container' && n.type !== 'line')
  for (let i = 0; i < solid.length; i += 1) {
    for (let j = i + 1; j < solid.length; j += 1) {
      const a = rectOf(solid[i])
      const b = rectOf(solid[j])
      const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
      const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
      if (overlapX > 1 && overlapY > 1) {
        issues.push({
          kind: 'overlap',
          message: `${named(solid[i])} and ${named(solid[j])} overlap by ${Math.round(overlapX)} x ${Math.round(overlapY)}px`,
          ids: [solid[i].id, solid[j].id]
        })
      }
    }
  }

  // A label that does not fit its own box: too many lines for the height, or a word wider than the
  // box, which the canvas and the export break in the middle. The wrapping is the export's.
  for (const node of diagram.nodes) {
    if (node.type === 'line' || !node.data.label || !node.size) continue
    // A stencil's small shapes carry their label below them, not inside (ADR 0080).
    if (node.type === 'stencil' && stencilLabelOutside(node.data.kind)) continue
    const type = styledNodeType(node.type)
    const defaults = NODE_STYLE_DEFAULTS[type]
    const font: FontSpec = {
      size: node.style?.fontSize ?? defaults.fontSize,
      weight: node.style?.fontWeight ?? defaults.fontWeight,
      family: node.style?.fontFamily ?? diagramFont
    }
    const stroke = node.style?.strokeWidth ?? defaults.strokeWidth
    // A step's arrow band takes room on the left, and its mark on the right (ADR 0080).
    const insets =
      node.type === 'stencil' ? stencilLabelInsets(node.data.kind) : { left: 0, right: 0 }
    const margin = 16
    // A container's label runs along the side it is on, which for a turned label is its height.
    const side = node.type === 'container' ? containerLabelSideOf(node.data.labelPosition) : 'top'
    const run = side === 'left' || side === 'right' ? node.size.height : node.size.width
    const available = Math.max(0, run - stroke * 2 - margin - insets.left - insets.right)
    const widest = node.data.label
      .split(/\s+/)
      .reduce((a, b) => (measureText(b, font) > measureText(a, font) ? b : a), '')
    if (available > 0 && measureText(widest, font) > available) {
      issues.push({
        kind: 'label-overflow',
        message: `the word "${widest}" in the label of ${named(node)} is wider than the box (${Math.round(node.size.width)}px) and breaks in the middle: widen the box or shorten the word`,
        ids: [node.id]
      })
      continue
    }
    if (type === 'container') continue
    const needed = wrapText(node.data.label, available, font).length * font.size * LINE_HEIGHT_EM
    if (needed > node.size.height - stroke * 2 + 1) {
      issues.push({
        kind: 'label-overflow',
        message: `the label of ${named(node)} needs about ${Math.round(needed)}px of height but the box is ${Math.round(node.size.height)}px high: make it taller or wider, or shorten the label`,
        ids: [node.id]
      })
    }
  }

  for (const node of diagram.nodes) {
    const parent = byId.get(node.parentId ?? '')
    if (!parent) continue
    const a = rectOf(node)
    const p = rectOf(parent)
    if (
      a.x < p.x - 0.5 ||
      a.y < p.y - 0.5 ||
      a.x + a.width > p.x + p.width + 0.5 ||
      a.y + a.height > p.y + p.height + 0.5
    ) {
      issues.push({
        kind: 'outside-container',
        message: `${named(node)} sticks out of its container ${named(parent)}`,
        ids: [node.id, parent.id]
      })
    }
  }

  // The edges as drawn: over an element, crossing, and their labels (ADR 0138).
  // One at a time: a large diagram has more than fit in the arguments of one call.
  const skip = new Set(hiddenList.map((h) => h.edgeId))
  for (const issue of edgeIssues(diagram, skip, diagramFont, { forPerson })) issues.push(issue)
  return issues
}
