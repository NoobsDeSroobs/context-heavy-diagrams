import { useEffect, useRef, useState } from 'react'
import { FieldRow } from '../ui/fields'
import { PEEK_CARD_MAX_HEIGHT, PEEK_CARD_WIDTH, clampPeekSize } from '@shared/preferences/peekCard'

// The Preferences rows that are more than one plain field.

// Local draft, resynced from `value` only while not focused — same
// technique as fields.tsx's own useDraft (not reused directly: it isn't
// exported, and mixing an exported hook into a component-only file would
// trip react-refresh/only-export-components). Generic
// (originally zoom-only) since ZoomLimitField and IsolateOpacityField
// below both need a fractional `step`, which NumberField's own draft
// doesn't expose.
function useNumberDraft(value: number): [string, (v: string) => void, () => void, () => void] {
  const [draft, setDraft] = useState(String(value))
  const focusedRef = useRef(false)
  useEffect(() => {
    if (!focusedRef.current) setDraft(String(value))
  }, [value])
  return [
    draft,
    setDraft,
    () => {
      focusedRef.current = true
    },
    () => {
      focusedRef.current = false
      setDraft(String(value))
    }
  ]
}

// One compact row, not two full-width NumberField rows — laid out as "Zoom limit: in [0.1]
// out[2.0]". min/max HTML attributes on each
// box keep the two ends from crossing each other in the UI, but don't
// stop a genuinely bad pair (min > max) from being saved — React Flow's
// own runtime behavior at that point is untested/unspecified, not
// something this field tries to prevent.
export function ZoomLimitField({
  minZoom,
  maxZoom,
  hint,
  onChange
}: {
  minZoom: number
  maxZoom: number
  hint: string
  onChange: (patch: { minZoom?: number; maxZoom?: number }) => void
}): React.JSX.Element {
  const [minDraft, setMinDraft, onMinFocus, onMinBlur] = useNumberDraft(minZoom)
  const [maxDraft, setMaxDraft, onMaxFocus, onMaxBlur] = useNumberDraft(maxZoom)
  return (
    <FieldRow label="Zoom limit" hint={hint}>
      <div className="preferences-zoom-limit">
        <span className="preferences-zoom-limit-label">in</span>
        <input
          type="number"
          className="property-number-field preferences-zoom-limit-input"
          step={0.05}
          min={0.01}
          max={1}
          value={minDraft}
          onFocus={onMinFocus}
          onChange={(e) => {
            setMinDraft(e.target.value)
            if (e.target.value !== '') onChange({ minZoom: Number(e.target.value) })
          }}
          onBlur={onMinBlur}
          title="Minimum zoom (most zoomed out)"
        />
        <span className="preferences-zoom-limit-label">out</span>
        <input
          type="number"
          className="property-number-field preferences-zoom-limit-input"
          step={0.5}
          min={1}
          value={maxDraft}
          onFocus={onMaxFocus}
          onChange={(e) => {
            setMaxDraft(e.target.value)
            if (e.target.value !== '') onChange({ maxZoom: Number(e.target.value) })
          }}
          onBlur={onMaxBlur}
          title="Maximum zoom (most zoomed in)"
        />
      </div>
    </FieldRow>
  )
}

// The Ctrl-hover card's width and greatest height on one row, laid out like the zoom
// limits. The stored value is kept inside its range as the number is typed; the box keeps what was
// typed until it loses focus.
export function HoverCardSizeField({
  width,
  maxHeight,
  hint,
  onChange
}: {
  width: number
  maxHeight: number
  hint: string
  onChange: (patch: { peekCardWidth?: number; peekCardMaxHeight?: number }) => void
}): React.JSX.Element {
  const [widthDraft, setWidthDraft, onWidthFocus, onWidthBlur] = useNumberDraft(width)
  const [heightDraft, setHeightDraft, onHeightFocus, onHeightBlur] = useNumberDraft(maxHeight)
  return (
    <FieldRow label="Hover card" hint={hint}>
      <div className="preferences-zoom-limit">
        <span className="preferences-zoom-limit-label">Width</span>
        <input
          type="number"
          className="property-number-field preferences-zoom-limit-input"
          step={10}
          min={PEEK_CARD_WIDTH.min}
          max={PEEK_CARD_WIDTH.max}
          value={widthDraft}
          onFocus={onWidthFocus}
          onChange={(e) => {
            setWidthDraft(e.target.value)
            if (e.target.value !== '') {
              onChange({ peekCardWidth: clampPeekSize(Number(e.target.value), PEEK_CARD_WIDTH) })
            }
          }}
          onBlur={onWidthBlur}
          title="Width in pixels"
        />
        <span className="preferences-zoom-limit-label">Height</span>
        <input
          type="number"
          className="property-number-field preferences-zoom-limit-input"
          step={10}
          min={PEEK_CARD_MAX_HEIGHT.min}
          max={PEEK_CARD_MAX_HEIGHT.max}
          value={heightDraft}
          onFocus={onHeightFocus}
          onChange={(e) => {
            setHeightDraft(e.target.value)
            if (e.target.value !== '') {
              onChange({
                peekCardMaxHeight: clampPeekSize(Number(e.target.value), PEEK_CARD_MAX_HEIGHT)
              })
            }
          }}
          onBlur={onHeightBlur}
          title="Greatest height in pixels; the card is shorter when its content is"
        />
      </div>
    </FieldRow>
  )
}

// Fractional 0-1 opacity. NumberField's draft has no `step`, for the same reason
// ZoomLimitField above has none. Same two-class combination as ZoomLimitField:
// .property-number-field supplies the theme-aware background, border and colour (its own width:
// 100% is what this field doesn't want), and .preferences-zoom-limit-input, layered after it,
// overrides only the width to a small fixed box and hides the native spinner. Dropping the first
// class leaves the input with no background or border rule, i.e. browser-default white, which is
// wrong in dark theme.
export function IsolateOpacityField({
  value,
  hint,
  onChange
}: {
  value: number
  hint: string
  onChange: (patch: { isolateOpacity: number }) => void
}): React.JSX.Element {
  const [draft, setDraft, onFocus, onBlur] = useNumberDraft(value)
  return (
    <FieldRow
      label="Isolate opacity"
      hint={hint}
      scrub={{
        value,
        mixed: false,
        min: 0,
        max: 1,
        step: 0.05,
        onChange: (next) => onChange({ isolateOpacity: next }),
        onSessionStart: () => {},
        onSessionEnd: () => {}
      }}
    >
      <input
        type="number"
        className="property-number-field preferences-zoom-limit-input"
        step={0.05}
        min={0}
        max={1}
        value={draft}
        onFocus={onFocus}
        onChange={(e) => {
          setDraft(e.target.value)
          if (e.target.value !== '') onChange({ isolateOpacity: Number(e.target.value) })
        }}
        onBlur={onBlur}
      />
    </FieldRow>
  )
}
