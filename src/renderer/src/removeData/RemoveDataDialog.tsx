import { useEffect, useState } from 'react'
import type { RemovalSummary } from '@shared/removeData/summary'

const UNINSTALL: Record<RemovalSummary['install'], string> = {
  windows: 'uninstall it from Windows Settings, under Apps.',
  deb: 'run sudo apt remove context-heavy-diagrams in a terminal.',
  snap: 'run sudo snap remove context-heavy-diagrams in a terminal.',
  appimage: 'delete the AppImage file.',
  macos: 'move it from Applications to the Trash.'
}

// Help -> Remove all app data. No click-outside close: nothing here should happen or vanish by a
// stray click.
export default function RemoveDataDialog({
  onClose,
  hasUnsavedChanges
}: {
  onClose: () => void
  hasUnsavedChanges: boolean
}): React.JSX.Element {
  const [summary, setSummary] = useState<RemovalSummary | null>(null)
  const [understood, setUnderstood] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const fail = (error: unknown): void =>
    setFailure(error instanceof Error ? error.message : String(error))

  useEffect(() => {
    window.api.describeDataRemoval().then(setSummary, fail)
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const blocked = hasUnsavedChanges
    ? 'Save your diagram and its notes first.'
    : summary?.blocked === 'other-windows'
      ? 'Close the other windows of the app first, then open this again.'
      : summary?.blocked === 'moved-folder'
        ? 'This copy of the app was started with its data folder moved, so it removes nothing. Delete the folder below yourself.'
        : null

  // A refusal comes back as a summary; when it goes through, the app is already closing.
  const remove = (): void => {
    window.api.removeAllData().then(setSummary, fail)
  }

  return (
    <div className="about-dialog-overlay">
      <div className="about-dialog remove-data-dialog" role="alertdialog" aria-modal="true">
        <div className="about-dialog-toolbar">
          <span className="about-dialog-title">Remove all app data</span>
        </div>
        <div className="about-dialog-body">
          <p>
            This deletes everything the app keeps for you on this computer, then closes the app:
          </p>
          <ul>
            <li>preferences, style palettes, and starred and recent diagrams</li>
            <li>
              icon packs you installed and icons you imported; diagrams that use them will show them
              as missing
            </li>
            <li>metamodels you added to the app</li>
            <li>recovery copies of unsaved work, and caches</li>
            {summary?.chdLink && <li>the chd link at {summary.chdLink}</li>}
          </ul>
          {summary && (
            <p className="remove-data-path">
              They are in <code>{summary.dataFolder}</code>. If anything is left there afterwards,
              delete the folder yourself.
            </p>
          )}
          <p>
            Your diagrams, their notes and pictures, and the AI files in your own folders stay. So
            does anything you set up in another app, such as the Claude Desktop extension or an MCP
            server entry.
          </p>
          {summary && summary.leftovers.length > 0 && (
            <>
              <p>The system also keeps these, for you to delete:</p>
              <ul>
                {summary.leftovers.map((path) => (
                  <li key={path} className="remove-data-path">
                    <code>{path}</code>
                  </li>
                ))}
              </ul>
            </>
          )}
          {summary && <p>To remove the app itself afterwards, {UNINSTALL[summary.install]}</p>}
          {blocked && <p className="remove-data-blocked">{blocked}</p>}
          {failure && <p className="remove-data-blocked">{failure}</p>}
          <label className="remove-data-confirm">
            <input
              type="checkbox"
              checked={understood}
              onChange={(event) => setUnderstood(event.target.checked)}
            />
            I understand this cannot be undone
          </label>
          <div className="alert-dialog-actions">
            <button
              type="button"
              disabled={!understood || !summary || blocked !== null}
              onClick={remove}
            >
              Remove and close
            </button>
            <button type="button" autoFocus onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
