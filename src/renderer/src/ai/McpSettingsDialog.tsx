import { useEffect, useRef, useState } from 'react'
import { MCP_SWITCHES, describeSwitches, type McpSwitchInfo } from '@shared/ai/mcpSwitches'
import { showAlert } from '../ui/alerts'

// AI -> Install the MCP server for -> Other apps (ADR 0110): the folder and the two switches in one
// place, and a button that puts the settings for an app that can use MCP servers on the clipboard. The
// folder is only ever set by the operating system's folder picker (Browse); both switches start off.
// Escape and Cancel close it without copying anything.
export default function McpSettingsDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [folder, setFolder] = useState('')
  const [allowWrite, setAllowWrite] = useState(false)
  const [allowDelete, setAllowDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const browseRef = useRef<HTMLButtonElement>(null)
  const folderRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    browseRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // A long path shows its end, where the folder's own name is.
  useEffect(() => {
    if (folderRef.current) folderRef.current.scrollLeft = folderRef.current.scrollWidth
  }, [folder])

  const browse = async (): Promise<void> => {
    const picked = await window.api.pickMcpFolder()
    if (picked) {
      setFolder(picked)
      setError(null)
    }
  }

  const copy = async (): Promise<void> => {
    setBusy(true)
    try {
      const result = await window.api.mcpServerSettings({ folder, allowWrite, allowDelete })
      window.api.copyToClipboard(result.settings)
      onClose()
      showAlert(
        `Copied settings for the MCP server on ${result.folder} (${describeSwitches(result)}). Paste them into the MCP settings of your app (the "mcpServers" part, in the app's own settings file).`,
        result.settings
      )
    } catch (err) {
      setError(
        `Could not make the MCP server settings: ${err instanceof Error ? err.message : String(err)}`
      )
      setBusy(false)
    }
  }

  const row = (
    info: McpSwitchInfo,
    checked: boolean,
    set: (on: boolean) => void
  ): React.ReactNode => (
    <label className="mcp-option">
      <input type="checkbox" checked={checked} onChange={(e) => set(e.target.checked)} />
      <span>
        <span className="mcp-option-title">{info.title}</span>
        <span className="mcp-option-description">
          {info.description.replace('Off by default. ', '')}
        </span>
      </span>
    </label>
  )

  return (
    <div className="about-dialog-overlay">
      <div
        className="about-dialog mcp-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mcp-dialog-title"
      >
        <div className="about-dialog-toolbar">
          <span className="about-dialog-title" id="mcp-dialog-title">
            Install the MCP server for other apps
          </span>
        </div>
        <div className="about-dialog-body">
          <p className="mcp-intro">
            Makes settings that point an app that can use MCP servers at one folder. The app starts
            the server on your computer, and the server makes no network connections. The assistant
            can always read everything in the folder.
          </p>

          <div className="mcp-folder">
            <input
              ref={folderRef}
              type="text"
              readOnly
              value={folder}
              placeholder="Choose the one folder the assistant may use"
              aria-label="Folder the assistant may use"
              title={folder}
            />
            <button type="button" ref={browseRef} onClick={() => void browse()}>
              Browse…
            </button>
          </div>

          <fieldset className="mcp-options">
            <legend>What the assistant may do besides reading</legend>
            {row(MCP_SWITCHES.write, allowWrite, setAllowWrite)}
            {row(MCP_SWITCHES.delete, allowDelete, setAllowDelete)}
          </fieldset>

          <p className="mcp-privacy">
            The server also runs git (read only) to get the last committed version of a diagram when
            it is asked what changed. That version can contain things you have since deleted, and
            the assistant will see them. Whatever the assistant reads is sent to its provider as
            part of your conversation, so do not choose a folder with confidential material or
            history unless that is acceptable.
          </p>

          {error && (
            <p className="mcp-error" role="alert">
              {error}
            </p>
          )}

          <div className="alert-dialog-actions">
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <button type="button" disabled={folder === '' || busy} onClick={() => void copy()}>
              Copy MCP config
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
