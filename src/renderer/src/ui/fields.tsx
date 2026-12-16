import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useRafThrottledCallback } from './useRafThrottledCallback'
import { useScrub, type ScrubConfig } from './useScrub'
import { ComboSelect, type ComboOption } from './ComboSelect'

// Shared, dumb field primitives for the property panel: generic value-in/onChange-out controls with
// no knowledge of NodeStyle/EdgeStyle or the diagram model, plus the "mixed across selection"
// display convention (blank or placeholder, not the first item's value). fieldValue.ts holds the
// FieldValue/computeFieldValue helpers they read; it is a separate file so this one exports only
// components (Fast Refresh requirement).

// Remembered open/closed state, per section, for the lifetime of the app
// session — module-level rather than component state, so
// closing "Transform" on one entity stays closed when a different entity/
// edge/container is selected next, instead of resetting on every remount
// (a selection change always remounts the whole property panel). Session-
// only on purpose, no persistence to disk — this is view state, not
// diagram content or a user Setting.
const sectionOpenState = new Map<string, boolean>()

export function CollapsibleSection({
  title,
  children,
  defaultOpen = true,
  sectionKey
}: {
  title: string
  children: ReactNode
  // Required-tags panel's allowed-values list wants collapsed by default —
  // every other caller keeps today's always-open behavior.
  defaultOpen?: boolean
  // Only needed when `title` is dynamic (carries a live count, e.g.
  // "Colors (3)") — remembered state has to key off something stable, or
  // every count change would look like a brand-new, never-seen section.
  // Defaults to `title` for the common case where the two are the same.
  sectionKey?: string
}): React.JSX.Element {
  const key = sectionKey ?? title
  const [open, setOpen] = useState(() => sectionOpenState.get(key) ?? defaultOpen)
  return (
    <div className="property-section">
      <button
        type="button"
        className="property-section-header"
        onClick={() =>
          setOpen((o) => {
            const next = !o
            sectionOpenState.set(key, next)
            return next
          })
        }
        aria-expanded={open}
      >
        <span className={`property-section-caret${open ? ' open' : ''}`}>▸</span>
        {title}
      </button>
      {open && <div className="property-section-body">{children}</div>}
    </div>
  )
}

// With `scrub`, dragging the label sideways changes the value (useScrub.ts).
export function FieldRow({
  label,
  children,
  scrub,
  hint
}: {
  label: string
  children: ReactNode
  scrub?: ScrubConfig
  // What the field means, shown as the label's hover text.
  hint?: string
}): React.JSX.Element {
  const handlers = useScrub(scrub)
  return (
    <label className="property-field">
      <span
        className={scrub ? 'property-field-label scrubbable' : 'property-field-label'}
        title={
          [hint, scrub ? 'Drag to change. Shift: finer, Ctrl: coarser' : undefined]
            .filter(Boolean)
            .join(' ') || undefined
        }
        {...(scrub ? handlers : {})}
      >
        {label}
      </span>
      {children}
    </label>
  )
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/

// A session groups every change between focus and blur into one undo step
// (beginContinuousEdit/endContinuousEdit), the pattern TextNode's rotate handle established for
// continuous gestures React Flow doesn't handle natively. A plain click that focuses nothing (the
// "clear" button) brackets itself explicitly.
//
// Both text inputs keep a local `draft` string, resynced from the incoming `value` only while not
// focused (the technique EditableLabel uses). A controlled input bound straight to `value` fights
// every keystroke: onChange -> parent state -> new `value` prop makes multi-character entry (typing
// "120" into a width field) unreliable, since intermediate keystrokes can be clobbered by the same
// tick's re-derived value.
function useDraft(
  value: string,
  mixed: boolean
): [string, (v: string) => void, () => void, () => void] {
  const [draft, setDraft] = useState(value)
  const focusedRef = useRef(false)
  useEffect(() => {
    if (!focusedRef.current) setDraft(value)
  }, [value, mixed])
  const onFocus = (): void => {
    focusedRef.current = true
  }
  const onBlur = (): void => {
    focusedRef.current = false
    setDraft(value)
  }
  return [draft, setDraft, onFocus, onBlur]
}

export function ColorField({
  label,
  value,
  mixed,
  onChange,
  onSessionStart,
  onSessionEnd,
  paletteColors
}: {
  label: string
  value: string | undefined
  mixed: boolean
  onChange: (value: string | undefined) => void
  onSessionStart: () => void
  onSessionEnd: () => void
  // User/org palette swatches — optional, purely a
  // quick-pick row; a click is a single discrete commit (session start+end
  // together), same treatment as the clear button below, not a drag
  // gesture like the native color input.
  paletteColors?: { label: string; value: string }[]
}): React.JSX.Element {
  const swatchValue = value && HEX_RE.test(value) ? value : '#808080'
  const [draft, setDraft, onDraftFocus, onDraftBlur] = useDraft(value ?? '', mixed)
  // A native color-input drag can fire dozens of onChange events per
  // second. Coalescing to one commit per animation frame keeps
  // the swatch fully live (60fps reads as continuous) without forcing a
  // state update, and everything downstream of it, on every single tick.
  const throttledOnChange = useRafThrottledCallback(onChange)
  return (
    <FieldRow label={label}>
      <div className="property-color-field">
        <input
          type="color"
          className={mixed ? 'property-color-swatch mixed' : 'property-color-swatch'}
          value={swatchValue}
          onFocus={onSessionStart}
          onChange={(event) => throttledOnChange(event.target.value)}
          onBlur={onSessionEnd}
          title={mixed ? 'Mixed' : (value ?? 'Unset')}
        />
        <input
          type="text"
          className="property-color-text"
          placeholder={mixed ? 'Mixed' : 'Unset'}
          value={draft}
          onFocus={() => {
            onDraftFocus()
            onSessionStart()
          }}
          onChange={(event) => {
            setDraft(event.target.value)
            onChange(event.target.value || undefined)
          }}
          onBlur={() => {
            onDraftBlur()
            onSessionEnd()
          }}
        />
        {value != null && (
          <button
            type="button"
            className="property-field-clear"
            title="Clear"
            aria-label="Clear"
            onClick={() => {
              onSessionStart()
              onChange(undefined)
              onSessionEnd()
            }}
          >
            ×
          </button>
        )}
      </div>
      {paletteColors && paletteColors.length > 0 && (
        <div className="property-palette-swatches">
          {paletteColors.map((c) => (
            <button
              key={c.label + c.value}
              type="button"
              className="property-palette-swatch"
              style={{ backgroundColor: c.value }}
              title={c.label}
              aria-label={c.label}
              onClick={() => {
                onSessionStart()
                onChange(c.value)
                onSessionEnd()
              }}
            />
          ))}
        </div>
      )}
    </FieldRow>
  )
}

export function NumberField({
  label,
  value,
  mixed,
  min,
  max,
  step,
  hint,
  onChange,
  onSessionStart,
  onSessionEnd
}: {
  label: string
  value: number | undefined
  mixed: boolean
  min?: number
  max?: number
  // The arrow keys' and spinner's step; the browser's own default is 1, which suits a size or a
  // width and not a field that is a fraction or a multiplier.
  step?: number
  // Hover text for the label.
  hint?: string
  onChange: (value: number | undefined) => void
  onSessionStart: () => void
  onSessionEnd: () => void
}): React.JSX.Element {
  const [draft, setDraft, onDraftFocus, onDraftBlur] = useDraft(
    value != null ? String(value) : '',
    mixed
  )
  return (
    <FieldRow
      label={label}
      hint={hint}
      scrub={{ value, mixed, min, max, step, onChange, onSessionStart, onSessionEnd }}
    >
      <input
        type="number"
        className="property-number-field"
        placeholder={mixed ? 'Mixed' : undefined}
        min={min}
        max={max}
        step={step}
        value={draft}
        onFocus={() => {
          onDraftFocus()
          onSessionStart()
        }}
        onChange={(event) => {
          setDraft(event.target.value)
          const raw = event.target.value
          onChange(raw === '' ? undefined : Number(raw))
        }}
        onBlur={() => {
          onDraftBlur()
          onSessionEnd()
        }}
      />
    </FieldRow>
  )
}

// Slider and number, linked: both are controlled from the same value/onChange, so they stay in sync
// without extra wiring. Built for the fillOpacity/strokeOpacity/fontOpacity fields (per-channel
// opacity; see TextStyle.fontOpacity) and usable for any bounded numeric field that reads as a
// slider, e.g. an edge label's position. Mixed selections show the slider at `defaultValue`, since
// a range input can't be blank the way NumberField's placeholder is.
export function SliderField({
  label,
  value,
  mixed,
  min = 0,
  max = 100,
  defaultValue = 100,
  onChange,
  onSessionStart,
  onSessionEnd
}: {
  label: string
  value: number | undefined
  mixed: boolean
  min?: number
  max?: number
  defaultValue?: number
  onChange: (value: number | undefined) => void
  onSessionStart: () => void
  onSessionEnd: () => void
}): React.JSX.Element {
  const [draft, setDraft, onDraftFocus, onDraftBlur] = useDraft(
    value != null ? String(value) : String(defaultValue),
    mixed
  )
  const sliderValue = mixed ? defaultValue : (value ?? defaultValue)

  const applyNumeric = (raw: number): void => {
    setDraft(String(raw))
    onChange(raw)
  }

  return (
    <FieldRow
      label={label}
      scrub={{ value, mixed, min, max, onChange, onSessionStart, onSessionEnd }}
    >
      <div className="property-slider-field">
        <input
          type="range"
          min={min}
          max={max}
          className={mixed ? 'property-range-slider mixed' : 'property-range-slider'}
          value={sliderValue}
          onFocus={onSessionStart}
          onChange={(event) => applyNumeric(Number(event.target.value))}
          onBlur={onSessionEnd}
        />
        <input
          type="number"
          className="property-range-number"
          min={min}
          max={max}
          placeholder={mixed ? 'Mixed' : undefined}
          value={draft}
          onFocus={() => {
            onDraftFocus()
            onSessionStart()
          }}
          onChange={(event) => {
            setDraft(event.target.value)
            const raw = event.target.value
            onChange(raw === '' ? undefined : Number(raw))
          }}
          onBlur={() => {
            onDraftBlur()
            onSessionEnd()
          }}
        />
      </div>
    </FieldRow>
  )
}

// A dropdown you can type into (ComboSelect.tsx): click it, start writing, and the list narrows to
// what matches. An option with a `group` is listed under a heading; options without one come first,
// and groups keep the order they first appear in. `terms` are extra words an option is found by.
export function SelectField<T extends string>({
  label,
  value,
  mixed,
  options,
  hint,
  onChange,
  pushSnapshot
}: {
  label: string
  value: T | undefined
  mixed: boolean
  options: ComboOption<T>[]
  // Hover text for the label.
  hint?: string
  onChange: (value: T) => void
  pushSnapshot: () => void
}): React.JSX.Element {
  return (
    <FieldRow label={label} hint={hint}>
      <ComboSelect
        ariaLabel={label}
        value={value}
        mixed={mixed}
        options={options}
        onChange={(next) => {
          pushSnapshot()
          onChange(next)
        }}
      />
    </FieldRow>
  )
}
