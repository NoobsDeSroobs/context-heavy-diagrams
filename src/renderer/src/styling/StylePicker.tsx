import { createPortal } from 'react-dom'
import { useMemo, useState } from 'react'
import type { EdgeStyle, LegendEntry } from '@shared/diagram'
import { searchLineStylePresets } from './builtinLineStylePresets'
import EdgeLinePreview from './EdgeLinePreview'

interface StylePickerProps {
  anchorRect: DOMRect
  onPick: (style: Partial<EdgeStyle>) => void
  // The diagram's own line entries, offered first when the picker sets the look of new edges
  //`currentLineId` is the one new edges follow now. Picking it again stops that.
  lines?: LegendEntry[]
  currentLineId?: string
  onPickLine?: (id: string) => void
  onClose: () => void
}

const PICKER_WIDTH = 220

// Searchable named-preset picker for an edge's line style/markers — see
// Reuses IconPicker's exact fixed-positioned popup shell
// (.icon-picker/.icon-picker-search/.icon-picker-scroll classes) so this
// and the icon picker feel like the same interaction pattern, not two to
// learn. Picking an entry just pre-fills the raw style fields (lineStyle/
// startMarker/endMarker) via the same updateEdgeStyle the property panel
// uses — nothing "remembers" which preset was picked.
export default function StylePicker({
  anchorRect,
  onPick,
  lines = [],
  currentLineId,
  onPickLine,
  onClose
}: StylePickerProps): React.JSX.Element {
  const [query, setQuery] = useState('')
  const results = useMemo(() => searchLineStylePresets(query), [query])
  const matchingLines = useMemo(
    () => lines.filter((line) => line.label.toLowerCase().includes(query.trim().toLowerCase())),
    [lines, query]
  )

  const left = Math.min(anchorRect.right + 8, window.innerWidth - PICKER_WIDTH - 8)
  const top = Math.min(anchorRect.top, window.innerHeight - 280)

  // Outside whatever opened it: a panel that fades would clip it (scroll-edges.css).
  return createPortal(
    <div className="icon-picker nodrag nopan" style={{ left, top, width: PICKER_WIDTH }}>
      <input
        className="icon-picker-search"
        placeholder="Search line styles…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        autoFocus
      />
      <div className="icon-picker-scroll">
        <div className="style-picker-list">
          {onPickLine && matchingLines.length > 0 && (
            <>
              <div className="icon-picker-label">Lines of this diagram</div>
              {matchingLines.map((line) => (
                <button
                  key={line.id}
                  type="button"
                  className="style-picker-item"
                  aria-pressed={line.id === currentLineId}
                  title={
                    line.id === currentLineId
                      ? 'New edges are drawn with this line. Pick it again to stop.'
                      : 'Draw new edges with this line'
                  }
                  onClick={() => onPickLine(line.id)}
                >
                  <EdgeLinePreview
                    look={{
                      stroke: line.color,
                      strokeWidth: line.strokeWidth,
                      lineStyle: line.lineStyle,
                      startMarker: line.startMarker,
                      endMarker: line.endMarker,
                      dashLength: line.dashLength,
                      dashGap: line.dashGap
                    }}
                  />
                  {line.label}
                  {line.id === currentLineId ? ' ✓' : ''}
                </button>
              ))}
              <div className="icon-picker-label">Presets, for every diagram</div>
            </>
          )}
          {results.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="style-picker-item"
              onClick={() => onPick(preset.style)}
            >
              <EdgeLinePreview look={preset.style} />
              {preset.label}
            </button>
          ))}
          {results.length === 0 && <div className="icon-picker-label">No matches</div>}
        </div>
      </div>
      <div className="icon-picker-actions">
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </div>,
    document.body
  )
}
