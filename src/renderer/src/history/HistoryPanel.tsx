import { useSyncExternalStore } from 'react'
import type { DiagramState, DiagramStore, Version } from '../canvas/diagramStore'
import { describeNote, describeVersion } from './describeVersion'

// Read once for a pair of versions: the list is drawn again at every change, a drag included.
const told = new WeakMap<DiagramState, { from: DiagramState; words: string }>()

function wordsFor({ state, made }: Version): string {
  if (!made) return 'Start of history'
  if (made.note) return describeNote(state, made.note)
  if (made.fields.length === 0) return 'Changing…'
  const known = told.get(state)
  if (known && known.from === made.from) return known.words
  const words = describeVersion(made.from, state, made.fields)
  told.set(state, { from: made.from, words })
  return words
}

const timeOf = (at: number): string =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })

function PinIcon(): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M5 2h6l-1 1v4l2 2v1H4V9l2-2V3z" />
      <path d="M8 10v5" />
    </svg>
  )
}

// The steps that can be undone and redone. A pin keeps one from being dropped as too old.
export default function HistoryPanel({
  store,
  limit,
  onGoTo,
  onClose
}: {
  store: DiagramStore
  limit: number
  onGoTo: (index: number) => void
  onClose: () => void
}): React.JSX.Element {
  const { list, current } = useSyncExternalStore(store.subscribe, store.versions)
  // As the limit counts them: once this has reached it, the next change drops a step.
  const used = Math.min(limit, Math.max(0, list.filter((version) => !version.pinned).length - 1))

  return (
    <div className="history-panel">
      <div className="history-panel-toolbar">
        <span className="history-panel-title">History</span>
        <button type="button" className="history-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="history-panel-body">
        <div className="history-heading">
          <span>Steps, newest first</span>
          <span
            className="history-count"
            title="Steps used, of the number set in Preferences. Pinned steps are not counted."
          >
            {used} / {limit}
          </span>
        </div>
        <ul className="history-list" aria-label="Steps">
          {list
            .map((version, index) => {
              const words = wordsFor(version)
              return (
                <li key={version.point} className="history-row">
                  <button
                    type="button"
                    className={`history-step${index === current ? ' is-current' : ''}${
                      index > current ? ' is-undone' : ''
                    }`}
                    aria-current={index === current ? 'step' : undefined}
                    onClick={() => onGoTo(index)}
                  >
                    <span className="history-words">{words}</span>
                    <span className="history-time">{timeOf(version.at)}</span>
                  </button>
                  <button
                    type="button"
                    className="history-pin"
                    aria-pressed={version.pinned}
                    aria-label={`Pin: ${words}`}
                    title={
                      version.pinned
                        ? 'Pinned: new steps will not push it out of the history'
                        : 'Pin, so that new steps do not push it out of the history'
                    }
                    onClick={() => store.pin(version.point, !version.pinned)}
                  >
                    <PinIcon />
                  </button>
                </li>
              )
            })
            .reverse()}
        </ul>
      </div>
    </div>
  )
}
