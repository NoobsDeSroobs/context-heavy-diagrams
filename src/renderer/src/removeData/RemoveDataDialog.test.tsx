import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RemovalSummary } from '@shared/removeData/summary'
import RemoveDataDialog from './RemoveDataDialog'

const SUMMARY: RemovalSummary = {
  dataFolder: '/home/someone/.config/context-heavy-diagrams',
  blocked: null,
  chdLink: null,
  install: 'deb',
  leftovers: []
}

afterEach(cleanup)

async function open(
  summary: RemovalSummary,
  hasUnsavedChanges = false
): Promise<{ removeAllData: ReturnType<typeof vi.fn>; button: HTMLButtonElement }> {
  const removeAllData = vi.fn().mockResolvedValue(summary)
  window.api = {
    describeDataRemoval: vi.fn().mockResolvedValue(summary),
    removeAllData
  } as unknown as typeof window.api
  render(<RemoveDataDialog onClose={() => {}} hasUnsavedChanges={hasUnsavedChanges} />)
  await screen.findByText(summary.dataFolder)
  return { removeAllData, button: screen.getByRole('button', { name: 'Remove and close' }) }
}

describe('RemoveDataDialog', () => {
  it('removes only after the box is ticked', async () => {
    const { removeAllData, button } = await open(SUMMARY)
    expect(button.disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox'))
    expect(button.disabled).toBe(false)
    fireEvent.click(button)
    expect(removeAllData).toHaveBeenCalledOnce()
  })

  it('stays off with unsaved changes', async () => {
    const { button } = await open(SUMMARY, true)
    fireEvent.click(screen.getByRole('checkbox'))
    expect(button.disabled).toBe(true)
  })

  it('stays off with another window open', async () => {
    const { button } = await open({ ...SUMMARY, blocked: 'other-windows' })
    fireEvent.click(screen.getByRole('checkbox'))
    expect(button.disabled).toBe(true)
  })
})
