import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FirstStartQuestion } from '@shared/firstStart/questions'
import FirstStartQuestions from './FirstStartQuestions'

let ask: (questions: FirstStartQuestion[]) => void
const answer = vi.fn<(question: string, accept: boolean) => Promise<string | null>>()

beforeEach(() => {
  answer.mockReset()
  answer.mockResolvedValue(null)
  Object.assign(window, {
    api: {
      onFirstStartQuestions: (callback: (questions: FirstStartQuestion[]) => void) => {
        ask = callback
        return () => undefined
      },
      answerFirstStartQuestion: answer
    }
  })
})
afterEach(cleanup)

describe('the first-start questions', () => {
  it('shows nothing until main asks', () => {
    const { container } = render(<FirstStartQuestions />)
    expect(container.textContent).toBe('')
  })

  it('warns that shared content may leave the computer before the AI menu is shown', () => {
    render(<FirstStartQuestions />)
    act(() => ask(['ai']))
    expect(screen.getByRole('status').textContent).toContain('may leave your computer')
  })

  it('answers each question on its own', async () => {
    render(<FirstStartQuestions />)
    act(() => ask(['ai', 'chd']))
    await act(async () => void fireEvent.click(screen.getByText('Leave it off')))
    expect(answer).toHaveBeenCalledWith('ai', false)
    expect(screen.getByRole('status').textContent).toContain('chd')
  })

  it('shows what main says after adding chd, until OK', async () => {
    answer.mockResolvedValue('chd was added.')
    render(<FirstStartQuestions />)
    act(() => ask(['chd']))
    await act(async () => void fireEvent.click(screen.getByText('Add it')))
    expect(answer).toHaveBeenCalledWith('chd', true)
    expect(screen.getByRole('status').textContent).toContain('chd was added.')
    fireEvent.click(screen.getByText('OK'))
    expect(screen.queryByRole('status')).toBeNull()
  })
})
