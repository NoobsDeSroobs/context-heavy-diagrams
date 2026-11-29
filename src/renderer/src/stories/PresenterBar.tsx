interface PresenterBarProps {
  name: string
  // The name of the step being shown, when it has one (the start state never does).
  stepName?: string
  step: number
  steps: number
  // Whether the controls are shown: they appear when the mouse moves (see usePresenterActivity).
  awake: boolean
  onPrevious: () => void
  onNext: () => void
  onLeave: () => void
}

// The presenter's controls (ADR 0194): over the canvas, out of sight until the mouse moves. The keys do
// the same (arrows, space, Home, End, Escape), so the bar is for the mouse. The step count is always
// there, small and faint in the corner, so the person can see how far the story has come. The name of
// the step is part of the bar, so it shows when the mouse moves and is out of the way otherwise.
export default function PresenterBar({
  name,
  stepName,
  step,
  steps,
  awake,
  onPrevious,
  onNext,
  onLeave
}: PresenterBarProps): React.JSX.Element {
  return (
    <>
      <div className="presenter-count" role="status" aria-label={`Step ${step} of ${steps}`}>
        {step}/{steps}
      </div>
      <div
        className={awake ? 'presenter-bar nodrag nopan is-awake' : 'presenter-bar nodrag nopan'}
        role="toolbar"
        aria-label="Presenter"
      >
        <span className="presenter-bar-name" title={name}>
          {name}
        </span>
        {stepName && (
          <span className="presenter-bar-step" title={stepName}>
            {stepName}
          </span>
        )}
        <button type="button" onClick={onPrevious} disabled={step <= 0} aria-label="Previous step">
          ◀
        </button>
        <button type="button" onClick={onNext} disabled={step >= steps} aria-label="Next step">
          ▶
        </button>
        <button type="button" onClick={onLeave} title="Leave the presentation (Esc)">
          Leave
        </button>
      </div>
    </>
  )
}
