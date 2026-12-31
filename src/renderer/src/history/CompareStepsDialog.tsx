import { useState } from 'react'
import type { StepChoices } from './compareSteps'
import PinIcon from './PinIcon'
import { timeOf } from './versionWords'

// Picks two steps of the history to compare. A third pick replaces the one picked longest ago.
// Escape cancels; like the other dialogs, a stray click outside does not close it.
export default function CompareStepsDialog({
  steps,
  onCompare,
  onClose
}: {
  // As the history was when the dialog was opened.
  steps: StepChoices
  onCompare: (one: number, other: number) => void
  onClose: () => void
}): React.JSX.Element {
  const [picked, setPicked] = useState<number[]>([])

  const toggle = (point: number): void =>
    setPicked((held) =>
      held.includes(point) ? held.filter((p) => p !== point) : [...held, point].slice(-2)
    )

  return (
    <div
      className="about-dialog-overlay"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <div
        className="about-dialog alert-dialog compare-steps-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Compare history steps"
      >
        <div className="about-dialog-toolbar">
          <span className="about-dialog-title">Compare history steps</span>
        </div>
        <div className="about-dialog-body">
          <p>Pick two steps. The later one is compared against the earlier one.</p>
          <ul className="compare-steps-list" aria-label="Steps">
            {steps.list.map((step, index) => (
              <li key={step.point}>
                <label
                  className={`compare-steps-row${index === steps.current ? ' is-current' : ''}${
                    index < steps.current ? ' is-undone' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    autoFocus={index === 0}
                    checked={picked.includes(step.point)}
                    onChange={() => toggle(step.point)}
                  />
                  <span className="history-words">{step.words}</span>
                  {step.pinned && (
                    <span className="compare-steps-pin history-pin" title="Pinned">
                      <PinIcon />
                    </span>
                  )}
                  <span className="history-time">{timeOf(step.at)}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="alert-dialog-actions">
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              disabled={picked.length !== 2}
              onClick={() => onCompare(picked[0], picked[1])}
            >
              Compare
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
