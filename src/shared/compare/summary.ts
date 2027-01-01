// A comparison in a few lines, for where there is no room to draw it: the close prompt.

import {
  describeCount,
  flattenReview,
  type Classification,
  type CompareStatus,
  type ElementCount
} from './classify.ts'

const MODIFIED: CompareStatus[] = ['links', 'content', 'restyled']

// Empty when the comparison lists nothing, which is not to say that the two files are the same.
export function summarizeComparison(c: Classification): string {
  const count = (statuses: CompareStatus[]): ElementCount => {
    const items = flattenReview(c.review).filter((item) => statuses.includes(item.change.status))
    const nodes = items.filter((item) => item.kind === 'node').length
    return { nodes, edges: items.length - nodes }
  }
  const lines = (
    [
      ['Modified', count(MODIFIED)],
      ['Added', count(['added'])],
      ['Removed', count(['removed'])],
      ['Only moved or restyled', c.layoutOnly]
    ] as const
  )
    .filter(([, { nodes, edges }]) => nodes + edges > 0)
    .map(([name, elements]) => `${name}: ${describeCount(elements)}`)
  if (c.diagramLevel.length > 0) {
    lines.push(`Also changed: ${c.diagramLevel.map((change) => change.name).join(', ')}`)
  }
  return lines.join('\n')
}
