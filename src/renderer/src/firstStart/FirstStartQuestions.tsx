import { useEffect, useState } from 'react'
import type { FirstStartQuestion } from '@shared/firstStart/questions'

interface Wording {
  text: React.JSX.Element
  yes: string
  no: string
}

const QUESTIONS: Record<FirstStartQuestion, Wording> = {
  ai: {
    text: (
      <>
        <strong>Show the AI menu?</strong> It only prepares your diagrams for AI tools you choose.
        Anything you share with an assistant, diagram contents included, may leave your computer and
        be sent to the company that runs it. You can change this later in Preferences.
      </>
    ),
    yes: 'Show the menu',
    no: 'Leave it off'
  },
  chd: {
    text: (
      <>
        <strong>Add the chd command to your PATH?</strong> A link in ~/.local/bin lets you type chd
        in a terminal, from any folder.
      </>
    ),
    yes: 'Add it',
    no: 'No'
  }
}

// The first-start questions an installer could not ask, each a line across the top of the window
// like the icon pack question, so the window is not covered while they wait.
export default function FirstStartQuestions(): React.JSX.Element | null {
  const [open, setOpen] = useState<FirstStartQuestion[]>([])
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => window.api.onFirstStartQuestions(setOpen), [])

  const answer = async (question: FirstStartQuestion, accept: boolean): Promise<void> => {
    setOpen((questions) => questions.filter((q) => q !== question))
    const reply = await window.api.answerFirstStartQuestion(question, accept)
    if (reply) setMessage(reply)
  }

  return (
    <>
      {open.map((question) => {
        const { text, yes, no } = QUESTIONS[question]
        return (
          <div key={question} className="first-start-question" role="status">
            <span className="first-start-question-text">{text}</span>
            <span className="first-start-question-actions">
              <button type="button" onClick={() => void answer(question, true)}>
                {yes}
              </button>
              <button type="button" onClick={() => void answer(question, false)}>
                {no}
              </button>
            </span>
          </div>
        )
      })}
      {message && (
        <div className="first-start-question" role="status">
          <span className="first-start-question-text">{message}</span>
          <span className="first-start-question-actions">
            <button type="button" onClick={() => setMessage(null)}>
              OK
            </button>
          </span>
        </div>
      )}
    </>
  )
}
