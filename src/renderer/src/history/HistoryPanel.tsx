import { useState, useSyncExternalStore } from 'react'
import type { DiagramState, DiagramStore, LockedVersion, Version } from '../canvas/diagramStore'
import { describeVersion } from './describeVersion'

// Read once for a pair of versions: the list is drawn again at every change, a drag included.
const told = new WeakMap<DiagramState, { before: DiagramState; words: string }>()

function wordsFor(list: Version[], index: number): string {
  const { state, fields } = list[index]
  if (!fields) return 'Start of history'
  if (fields.length === 0) return 'Changing…'
  const before = list[index - 1].state
  const known = told.get(state)
  if (known && known.before === before) return known.words
  const words = describeVersion(before, state, fields)
  told.set(state, { before, words })
  return words
}

const timeOf = (at: number): string =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })

// The name of a locked version, edited in place and kept when the field loses focus or Enter is
// pressed. A blank one puts the old name back.
function VersionName({
  name,
  onRename
}: {
  name: string
  onRename: (name: string) => void
}): React.JSX.Element {
  const [draft, setDraft] = useState(name)
  return (
    <input
      type="text"
      className="history-name"
      value={draft}
      aria-label="Version name"
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft.trim()) onRename(draft)
        setDraft(draft.trim() || name)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
    />
  )
}

// The steps that can be undone and redone, and the versions locked in among them.
export default function HistoryPanel({
  store,
  onGoTo,
  onRestore,
  onClose
}: {
  store: DiagramStore
  onGoTo: (index: number) => void
  onRestore: (id: number) => void
  onClose: () => void
}): React.JSX.Element {
  const { list, current, locked } = useSyncExternalStore(store.subscribe, store.versions)
  // The lock whose removal was asked for once and would lose its version for good.
  const [dropping, setDropping] = useState<number | null>(null)
  const lockOf = (version: Version): LockedVersion | undefined =>
    locked.find((kept) => kept.point === version.point)
  const remove = (kept: LockedVersion): void => {
    const elsewhere = list.some((version) => version.point === kept.point)
    if (!elsewhere && dropping !== kept.id) return setDropping(kept.id)
    setDropping(null)
    store.unlock(kept.id)
  }

  return (
    <div className="history-panel">
      <div className="history-panel-toolbar">
        <span className="history-panel-title">History</span>
        <button type="button" className="history-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="history-panel-body">
        <button
          type="button"
          disabled={!!lockOf(list[current])}
          onClick={() => store.lock(current)}
        >
          {lockOf(list[current]) ? 'This version is locked' : 'Lock this version'}
        </button>
        <p className="history-hint">
          A locked version stays however much you change, until the diagram is closed. It is not
          saved in the file.
        </p>

        {locked.length > 0 && (
          <>
            <span className="history-heading">Locked versions</span>
            <ul className="history-list" aria-label="Locked versions">
              {locked.map((kept) => (
                <li key={kept.id} className="history-locked">
                  <VersionName name={kept.name} onRename={(name) => store.rename(kept.id, name)} />
                  <span className="history-time">{timeOf(kept.at)}</span>
                  <button
                    type="button"
                    disabled={kept.point === list[current].point}
                    title="Make this version the diagram again. Undo brings you back."
                    onClick={() => onRestore(kept.id)}
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(kept)}
                    onBlur={() => setDropping(null)}
                  >
                    {dropping === kept.id ? 'Remove for good?' : 'Remove'}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <span className="history-heading">Steps, newest first</span>
        <ul className="history-list" aria-label="Steps">
          {list
            .map((version, index) => {
              const words = wordsFor(list, index)
              const kept = lockOf(version)
              return (
                <li key={index} className="history-row">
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
                    className="history-lock"
                    aria-pressed={!!kept}
                    aria-label={`Lock: ${words}`}
                    onClick={() => (kept ? remove(kept) : store.lock(index))}
                  >
                    {kept ? 'Locked' : 'Lock'}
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
