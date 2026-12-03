import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { PackList, PackSummary } from '@shared/icons/installedPacks'
import IconPackManager from './IconPackManager'

const pack = (name: string, version: string, extra: Partial<PackSummary> = {}): PackSummary => ({
  folder: name,
  meta: { name, description: '', ifMissing: '', version },
  subsets: [],
  iconCount: 3,
  duplicateOf: null,
  problems: [],
  ...extra
})

const installTabler = vi.fn(() => new Promise(() => undefined))

function show(packs: PackSummary[], tablerVersion: string): void {
  const list: PackList = { folder: '/packs', packs, tablerVersion }
  Object.assign(window, {
    api: {
      listIconPacks: () => Promise.resolve(list),
      onIconPacksChanged: () => () => undefined,
      onIconPackProgress: () => () => undefined,
      onIconPackInstallEnded: () => () => undefined,
      installTablerPack: installTabler,
      showIconPacksFolder: () => Promise.resolve()
    }
  })
  render(<IconPackManager />)
}

afterEach(() => {
  cleanup()
  installTabler.mockClear()
})

describe('the Tabler update in the icon pack manager', () => {
  it('offers an update when the app comes with a newer Tabler than the installed pack', async () => {
    show([pack('Tabler', '3.34.1')], '3.35.0')
    expect(await screen.findByText(/comes with Tabler 3\.35\.0/)).toBeTruthy()
    fireEvent.click(screen.getByText('Update the pack'))
    expect(installTabler).toHaveBeenCalledTimes(1)
  })

  it('offers nothing when the installed pack is as new as the app', async () => {
    show([pack('Tabler', '3.35.0')], '3.35.0')
    await waitFor(() => expect(screen.getByText('Tabler')).toBeTruthy())
    expect(screen.queryByText('Update the pack')).toBeNull()
  })

  it('offers nothing for another pack, a second folder of the name, or an unreadable app version', async () => {
    show([pack('AWS', '1'), pack('Tabler', '1', { duplicateOf: 'Tabler-old' })], '3.35.0')
    await waitFor(() => expect(screen.getByText('AWS')).toBeTruthy())
    expect(screen.queryByText('Update the pack')).toBeNull()
    cleanup()
    show([pack('Tabler', '3.34.1')], '')
    await waitFor(() => expect(screen.getByText('Tabler')).toBeTruthy())
    expect(screen.queryByText('Update the pack')).toBeNull()
  })
})
