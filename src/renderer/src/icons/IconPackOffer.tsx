import { useEffect, useState } from 'react'

// The first-start question about the default icon pack: a line across the top of the
// window, so the window is not covered while it waits. Main asks once per run and remembers either
// answer.
export default function IconPackOffer(): React.JSX.Element | null {
  const [asked, setAsked] = useState(false)

  useEffect(() => window.api.onIconPackOffer(() => setAsked(true)), [])

  if (!asked) return null
  const answer = (accept: boolean): void => {
    setAsked(false)
    void window.api.answerIconPackOffer(accept)
  }
  return (
    <div className="first-start-question" role="status">
      <span
        className="first-start-question-text"
        title="You can also install it later from View > Icon packs."
      >
        <strong>Install the default icon pack?</strong> Tabler Icons, about 5,000 line icons;
        diagrams that use them show nothing until it is installed.
      </span>
      <span className="first-start-question-actions">
        <button type="button" onClick={() => answer(true)}>
          Install
        </button>
        <button type="button" onClick={() => answer(false)}>
          Not now
        </button>
      </span>
    </div>
  )
}
