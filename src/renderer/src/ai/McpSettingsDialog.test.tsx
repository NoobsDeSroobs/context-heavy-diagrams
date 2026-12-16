import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { McpSettingsChoice } from '@shared/ai/aiFolderResult'
import { MCP_SWITCHES } from '@shared/ai/mcpSwitches'
import McpSettingsDialog from './McpSettingsDialog'

vi.mock('../ui/alerts', () => ({ showAlert: vi.fn() }))
import { showAlert } from '../ui/alerts'

afterEach(cleanup)

let pickMcpFolder: ReturnType<typeof vi.fn>
let mcpServerSettings: ReturnType<typeof vi.fn>
let copyToClipboard: ReturnType<typeof vi.fn>
beforeEach(() => {
  vi.mocked(showAlert).mockClear()
  pickMcpFolder = vi.fn(async () => 'D:\\work\\diagrams')
  mcpServerSettings = vi.fn(async (choice: McpSettingsChoice) => ({
    ...choice,
    settings: '{"mcpServers":{}}'
  }))
  copyToClipboard = vi.fn()
  ;(window as unknown as { api: unknown }).api = {
    pickMcpFolder,
    mcpServerSettings,
    copyToClipboard
  }
})

const copyButton = (): HTMLButtonElement => screen.getByText('Copy MCP config') as HTMLButtonElement
const switchBox = (title: string): HTMLInputElement =>
  screen.getByLabelText(new RegExp(title.replace('?', '\\?'))) as HTMLInputElement

const chooseFolder = async (): Promise<void> => {
  fireEvent.click(screen.getByText('Browse…'))
  await waitFor(() =>
    expect((screen.getByLabelText('Folder the assistant may use') as HTMLInputElement).value).toBe(
      'D:\\work\\diagrams'
    )
  )
}

describe('the MCP settings dialog', () => {
  it('shows the folder and both switches in one view, the switches off', () => {
    render(<McpSettingsDialog onClose={() => {}} />)
    expect(screen.getByText('Browse…')).toBeTruthy()
    expect(switchBox(MCP_SWITCHES.write.title).checked).toBe(false)
    expect(switchBox(MCP_SWITCHES.delete.title).checked).toBe(false)
    expect(screen.getByText('Cancel')).toBeTruthy()
  })

  it('cannot copy before a folder is chosen', async () => {
    render(<McpSettingsDialog onClose={() => {}} />)
    expect(copyButton().disabled).toBe(true)
    await chooseFolder()
    expect(copyButton().disabled).toBe(false)
  })

  it('keeps the folder when the picker is cancelled', async () => {
    pickMcpFolder.mockResolvedValueOnce(null)
    render(<McpSettingsDialog onClose={() => {}} />)
    fireEvent.click(screen.getByText('Browse…'))
    await waitFor(() => expect(pickMcpFolder).toHaveBeenCalled())
    expect(copyButton().disabled).toBe(true)
  })

  it('copies the settings for exactly what was chosen, then closes and says so', async () => {
    const onClose = vi.fn()
    render(<McpSettingsDialog onClose={onClose} />)
    await chooseFolder()
    fireEvent.click(switchBox(MCP_SWITCHES.write.title))
    fireEvent.click(copyButton())
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(mcpServerSettings).toHaveBeenCalledWith({
      folder: 'D:\\work\\diagrams',
      allowWrite: true,
      allowDelete: false
    })
    expect(copyToClipboard).toHaveBeenCalledWith('{"mcpServers":{}}')
    expect(vi.mocked(showAlert).mock.calls[0][0]).toContain('D:\\work\\diagrams')
  })

  it('copies nothing when cancelled, by button or by Escape', () => {
    const onClose = vi.fn()
    render(<McpSettingsDialog onClose={onClose} />)
    fireEvent.click(screen.getByText('Cancel'))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
    expect(mcpServerSettings).not.toHaveBeenCalled()
    expect(copyToClipboard).not.toHaveBeenCalled()
  })

  it('shows why the settings could not be made and stays open', async () => {
    mcpServerSettings.mockRejectedValueOnce(new Error('"x" is not a folder.'))
    const onClose = vi.fn()
    render(<McpSettingsDialog onClose={onClose} />)
    await chooseFolder()
    fireEvent.click(copyButton())
    await screen.findByRole('alert')
    expect(screen.getByRole('alert').textContent).toContain('is not a folder')
    expect(onClose).not.toHaveBeenCalled()
    expect(copyButton().disabled).toBe(false)
  })
})
