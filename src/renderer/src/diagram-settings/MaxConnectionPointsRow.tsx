import { useEffect, useRef, useState } from 'react'
import { FieldRow } from '../ui/fields'

// Local draft, resynced only while not focused — same technique as
// every other blur-committed field in this app (RequiredTagsSection's
// useFieldDraft, PreferenceFields' useNumberDraft).
function useDraft(value: string): [string, (v: string) => void, () => void, () => void] {
  const [draft, setDraft] = useState(value)
  const focusedRef = useRef(false)
  useEffect(() => {
    if (!focusedRef.current) setDraft(value)
  }, [value])
  return [
    draft,
    setDraft,
    () => {
      focusedRef.current = true
    },
    () => {
      focusedRef.current = false
      setDraft(value)
    }
  ]
}

// The same setting as the Preferences row of that name, worded the same. A value set for this
// diagram shows a dot, the way back (Reset) and what the default is; otherwise the row says it uses
// the default.
export function MaxConnectionPointsRow({
  value,
  preferencesDefault,
  hint,
  onChange
}: {
  value: number | undefined
  hint: string
  preferencesDefault: number
  onChange: (value: number | undefined) => void
}): React.JSX.Element {
  const overridden = value !== undefined
  const [draft, setDraft, onFocus, onBlur] = useDraft(String(value ?? preferencesDefault))
  return (
    <FieldRow label="Max connection points per side" hint={hint}>
      <span className="settings-override">
        <input
          type="number"
          className="property-number-field settings-override-input"
          min={1}
          value={draft}
          onFocus={onFocus}
          onChange={(e) => {
            setDraft(e.target.value)
            if (e.target.value !== '') onChange(Number(e.target.value))
          }}
          onBlur={onBlur}
        />
        {overridden ? (
          <>
            <span className="settings-override-dot" title="Set for this diagram" />
            <button
              type="button"
              className="settings-override-reset"
              onClick={() => onChange(undefined)}
            >
              Reset
            </button>
            <span className="settings-override-note">mine is {preferencesDefault}</span>
          </>
        ) : (
          <span className="settings-override-note">my default</span>
        )}
      </span>
    </FieldRow>
  )
}
