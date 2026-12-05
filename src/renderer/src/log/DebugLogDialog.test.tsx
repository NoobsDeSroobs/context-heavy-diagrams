import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { LogEntry } from '@shared/log/logBuffer'
import DebugLogDialog from './DebugLogDialog'

afterEach(cleanup)

const entry = (over: Partial<LogEntry>): LogEntry => ({
  id: 1,
  time: Date.UTC(2026, 11, 5, 10, 15, 2),
  level: 'warn',
  source: 'main',
  message: 'icon not found: db.svg',
  hint: 'Link the icon again.',
  count: 1,
  ...over
})

function mockApi(initial: LogEntry[]): {
  push: (e: LogEntry) => void
  api: { copyToClipboard: ReturnType<typeof vi.fn>; clearLog: ReturnType<typeof vi.fn> }
} {
  let onEntry: (e: LogEntry) => void = () => {}
  const api = {
    listLog: vi.fn().mockResolvedValue(initial),
    clearLog: vi.fn().mockResolvedValue(undefined),
    onLogEntry: vi.fn((cb: (e: LogEntry) => void) => {
      onEntry = cb
      return () => {}
    }),
    onLogCleared: vi.fn(() => () => {}),
    copyToClipboard: vi.fn(),
    getAppVersion: vi.fn().mockResolvedValue('0.19.0'),
    platform: 'win32'
  }
  ;(window as unknown as { api: object }).api = api
  return { push: (e) => onEntry(e), api }
}

describe('the debug log window', () => {
  it('says what it holds and how long, and asks for a look before sharing', async () => {
    mockApi([])
    render(<DebugLogDialog onClose={vi.fn()} />)
    expect(screen.getByText(/kept in memory only/)).toBeTruthy()
    expect(screen.getByText(/never written to a file or sent anywhere/)).toBeTruthy()
    expect(
      screen.getByText(/should be safe to share, but check it before you paste it/)
    ).toBeTruthy()
    expect(await screen.findByText('Nothing has gone wrong since the app started.')).toBeTruthy()
  })

  it('lists each entry with what to do, and takes new ones while open', async () => {
    const { push } = mockApi([entry({})])
    render(<DebugLogDialog onClose={vi.fn()} />)
    expect(await screen.findByText('icon not found: db.svg')).toBeTruthy()
    expect(screen.getByText('Link the icon again.')).toBeTruthy()

    act(() =>
      push(entry({ id: 2, level: 'error', message: 'Uncaught TypeError', hint: undefined }))
    )
    expect(screen.getByText('Uncaught TypeError')).toBeTruthy()

    // The same entry counted up is one row, not two.
    act(() => push(entry({ id: 2, level: 'error', message: 'Uncaught TypeError', count: 3 })))
    expect(screen.getAllByText('Uncaught TypeError')).toHaveLength(1)
    expect(screen.getByText('×3')).toBeTruthy()
  })

  it('copies the log with the version it came from, and clears it', async () => {
    const { api } = mockApi([entry({})])
    render(<DebugLogDialog onClose={vi.fn()} />)
    await screen.findByText('icon not found: db.svg')

    fireEvent.click(screen.getByRole('button', { name: 'Copy log' }))
    await waitFor(() => expect(api.copyToClipboard).toHaveBeenCalledTimes(1))
    const copied = api.copyToClipboard.mock.calls[0][0] as string
    expect(copied.split('\n')[0]).toBe('Context-Heavy Diagrams 0.19.0, win32')
    expect(copied).toContain('WARN  [main] icon not found: db.svg')
    expect(copied).toContain('What to do: Link the icon again.')

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(api.clearLog).toHaveBeenCalledTimes(1)
  })

  it('numbers incidents and their entries, and opens one entry at a time', async () => {
    const t = Date.UTC(2026, 11, 5, 10, 0, 0)
    mockApi([
      entry({ id: 1, time: t, message: 'blocked' }),
      entry({ id: 2, time: t + 400, message: 'fetch failed' }),
      entry({ id: 3, time: t + 60_000, message: 'much later' })
    ])
    render(<DebugLogDialog onClose={vi.fn()} />)
    await screen.findByText('much later')
    expect(screen.getByText('Incident 1')).toBeTruthy()
    expect(screen.getByText('Incident 2')).toBeTruthy()
    expect(screen.getByText('1.1')).toBeTruthy()
    expect(screen.getByText('1.2')).toBeTruthy()
    expect(screen.getByText('2.1')).toBeTruthy()

    const heads = screen.getAllByRole('button', { name: /^(▸|▾)/ })
    expect(heads[0].getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(heads[0])
    expect(heads[0].getAttribute('aria-expanded')).toBe('true')
    expect(heads[1].getAttribute('aria-expanded')).toBe('false')
  })

  it('closes on Escape', async () => {
    mockApi([])
    const onClose = vi.fn()
    render(<DebugLogDialog onClose={onClose} />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })
})
