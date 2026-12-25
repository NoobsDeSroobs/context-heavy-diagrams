// What the hover card says about an element or connection of a comparison, for the compare window
// and the diff page alike. No I/O.

import { reviewKey, type Classification, type ElementKind } from './classify.ts'
import { STATUS_LABEL } from './format.ts'

export interface HoverCardContent {
  edge: boolean
  title: string
  status: string
  lines: string[]
}

export interface HoverSubject {
  kind: ElementKind
  id: string
  // The element's or the connection's own label.
  label: string
  // A connection's two ends, by label.
  ends?: [string, string]
}

// The later ids of elements the reviewer asked to be matched with an earlier one (see match.ts),
// as review keys.
export function describeHover(
  c: Classification,
  subject: HoverSubject,
  matched: ReadonlySet<string>
): HoverCardContent {
  const { kind, id } = subject
  const edge = kind === 'edge'
  const change = edge ? c.edges.get(id) : c.nodes.get(id)
  const lines = (change?.fields ?? []).flatMap((f) => f.lines)
  if (matched.has(reviewKey(subject))) {
    lines.push('id differs from the earlier version; matched by name and place (a guess)')
  }
  if (edge ? c.restyledEdges.has(id) : c.restyledNodes.has(id)) {
    lines.push('cosmetic look changed (font, text or route)')
  }
  if (edge && c.repairedEdges.has(id)) {
    lines.push('names a connection point its node lacks; drawn to the nearest one')
  }
  const firstLine = subject.label.split('\n')[0]
  const title = edge
    ? subject.label || `${subject.ends?.[0]} → ${subject.ends?.[1]}`
    : firstLine || '(unlabeled)'
  return {
    edge,
    title,
    status: change ? STATUS_LABEL[change.status] : 'Unchanged or only moved',
    lines
  }
}
