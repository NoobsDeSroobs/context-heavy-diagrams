import { useState } from 'react'

// The last thing on the Preferences tab. Confirmed in the panel, not with window.confirm(), which
// can leave another panel's <select> unresponsive (docs/known-issues.md).
export default function ResetPreferencesSection({
  onReset
}: {
  onReset: () => void
}): React.JSX.Element {
  const [confirming, setConfirming] = useState(false)

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)}>
        Reset preferences…
      </button>
    )
  }
  return (
    <div className="required-tag-value-confirm">
      <p>
        Put the settings back to their defaults, the theme, canvas background, default font and beta
        features among them? Your style palettes, default styles, gravity presets, starred and
        recent diagrams, metamodels folder and the AI menu stay as they are. This can’t be undone.
      </p>
      <div className="required-tag-value-confirm-actions">
        <button
          type="button"
          onClick={() => {
            onReset()
            setConfirming(false)
          }}
        >
          Reset
        </button>
        <button type="button" autoFocus onClick={() => setConfirming(false)}>
          Cancel
        </button>
      </div>
    </div>
  )
}
