import type { DiagramSize } from '@shared/canvas/diagramSize'
import { CULL_ABOVE, DRAW_ALL_BELOW } from '../canvas/culling'

// The "Size" block of the Diagnostics panel: how big the open diagram is, so a person can tell when it
// nears the size where it opens slowly or zooming out stalls (docs/architecture/performance.md). It is
// always shown, notices or not, and the numbers follow the diagram as it changes.
export default function SizeSection({
  size,
  drawnWhole
}: {
  size: DiagramSize
  // Whether the canvas draws every element, or only the window (canvas/culling.ts).
  drawnWhole: boolean
}): React.JSX.Element {
  const parts: [string, number][] = [
    ['Entities', size.entities],
    ['Containers', size.containers],
    ['Text', size.texts],
    ['Lines', size.lines],
    ['Stencils', size.stencils],
    ['Other', size.otherNodes],
    ['Edges', size.edges]
  ]
  const weights: [string, number][] = [
    ['Edges with bend points', size.edgesWithBendPoints],
    ['Animated edges', size.animatedEdges],
    ['With a note', size.withNotes],
    ['With a link to a diagram', size.withLinks],
    ['With icons', size.withIcons],
    ['With reference images', size.withReferences]
  ]
  const rows = (list: [string, number][]): React.JSX.Element[] =>
    list
      .filter(([, count]) => count > 0)
      .map(([label, count]) => (
        <tr key={label}>
          <th scope="row">{label}</th>
          <td>{count}</td>
        </tr>
      ))
  const weightRows = rows(weights)
  // Said on hover, not in the panel: most people do not need it.
  const explanation = `${
    drawnWhole
      ? `Every element is drawn. Above ${CULL_ABOVE} elements only the window is drawn.`
      : `Only the window is drawn. Every element is drawn again below ${DRAW_ALL_BELOW} elements.`
  } Elements are the entities, containers, text, lines, stencils and edges that are not hidden.`

  return (
    <div className="diagnostics-size">
      <p className="diagnostics-section-title">Size</p>
      {/* The kinds are folded away until asked for: the total is what most people look at. */}
      <details className="diagnostics-size-kinds">
        <summary className="diagnostics-size-total" title={explanation}>
          <span>Elements</span>
          <span>{size.elements}</span>
        </summary>
        <table className="diagnostics-size-table">
          <tbody>{rows(parts)}</tbody>
        </table>
      </details>
      {(size.hidden > 0 || weightRows.length > 0) && (
        <table className="diagnostics-size-table">
          <tbody>
            {size.hidden > 0 && (
              <tr>
                <th scope="row">Hidden by a visibility set</th>
                <td>{size.hidden}</td>
              </tr>
            )}
            {weightRows}
          </tbody>
        </table>
      )}
    </div>
  )
}
