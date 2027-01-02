import type { LayoutIssue } from '@shared/layout/layoutIssues'

// A heading for every kind, so that a new check cannot be left out of the panel.
const HEADINGS: Record<LayoutIssue['kind'], string> = {
  'label-room': 'Labels without room',
  'label-overflow': 'Labels too big for their box',
  overlap: 'Overlapping elements',
  'outside-container': 'Outside their container',
  'edge-through-element': 'Edges across elements',
  'edge-crossing': 'Crossing edges',
  'label-over-element': 'Labels over elements',
  'label-over-edge': 'Labels on edges',
  'label-over-label': 'Labels over labels',
  'label-over-container-title': 'Labels over container titles',
  'label-on-container-border': 'Labels on container borders'
}

// A kind with more than this starts folded, and no kind lists more rows than the second number.
const OPEN_UP_TO = 5
const ROWS_PER_KIND = 50

const sentence = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

// The "Layout" block of the Diagnostics panel: the layout problems an assistant is told of too,
// grouped by kind. Click a row to find the elements on the canvas. Nothing is shown when there are
// none.
export default function LayoutSection({
  issues,
  onReveal
}: {
  issues: LayoutIssue[]
  onReveal: (ids: string[]) => void
}): React.JSX.Element | null {
  if (issues.length === 0) return null
  const groups = (Object.keys(HEADINGS) as LayoutIssue['kind'][])
    .map((kind) => ({ kind, found: issues.filter((issue) => issue.kind === kind) }))
    .filter(({ found }) => found.length > 0)
  return (
    <div className="diagnostics-layout">
      <p className="diagnostics-section-title">Layout ({issues.length})</p>
      <p className="diagnostics-panel-hint">
        Things that can make the diagram harder to read. Click one to find it.
      </p>
      {groups.map(({ kind, found }) => (
        <details key={kind} open={found.length <= OPEN_UP_TO}>
          <summary className="diagnostics-layout-kind">
            {HEADINGS[kind]} ({found.length})
          </summary>
          <ul className="diagnostics-conformance-list">
            {found.slice(0, ROWS_PER_KIND).map((issue) => (
              <li key={`${issue.message} ${issue.ids.join(' ')}`}>
                <button
                  type="button"
                  className="diagnostics-missing-file-target"
                  title="Find this on the canvas"
                  onClick={() => onReveal(issue.ids)}
                >
                  {sentence(issue.message)}
                </button>
              </li>
            ))}
          </ul>
          {found.length > ROWS_PER_KIND && (
            <p className="diagnostics-panel-hint">And {found.length - ROWS_PER_KIND} more.</p>
          )}
        </details>
      ))}
    </div>
  )
}
