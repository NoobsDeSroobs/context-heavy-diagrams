import { useState } from 'react'
import type { StepChoices } from './compareStep'
import PinIcon from './PinIcon'
import { timeOf } from './versionWords'

// Picks the step of the history to compare the diagram with.
// Escape cancels; like the other dialogs, a stray click outside does not close it.
export default function CompareStepDialog({
  steps,
  onCompare,
  onClose
}: {
  // As the history was when the dialog was opened.
  steps: StepChoices
  onCompare: (point: number) => void
  onClose: () => void
}): React.JSX.Element {
  const [picked, setPicked] = useState<number | null>(null)

  return (
    <div
      className="about-dialog-overlay"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <div
        className="about-dialog alert-dialog compare-step-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Compare with a history step"
      >
        <div className="about-dialog-toolbar">
          <span className="about-dialog-title">Compare with a history step</span>
        </div>
        <div className="about-dialog-body">
          <p>Pick a step. The diagram as it is now is compared against it.</p>
          <ul className="compare-step-list" aria-label="Steps">
            {steps.list.map((step, index) => (
              <li key={step.point}>
                <label
                  className={`compare-step-row${index === steps.current ? ' is-current' : ''}${
                    index < steps.current ? ' is-undone' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="compare-step"
                    // The step the diagram is on has nothing to compare.
                    disabled={index === steps.current}
                    autoFocus={index === (steps.current === 0 ? 1 : 0)}
                    checked={picked === step.point}
                    onChange={() => setPicked(step.point)}
                  />
                  <span className="history-words">{step.words}</span>
                  {step.pinned && (
                    <span className="compare-step-pin history-pin" title="Pinned">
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
              disabled={picked === null}
              onClick={() => picked !== null && onCompare(picked)}
            >
              Compare
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
