import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PackList, PackSummary } from '@shared/icons/installedPacks'
import type { IconMeta } from '@shared/icons/pack'
import InstalledIconSections from './InstalledIconSections'
import { iconLabel, iconTooltip, matchingIcons, usablePacks } from './installedIconSearch'

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="M0 0h8v8z"/></svg>'

const iconMeta = (meta: Partial<IconMeta>): IconMeta => ({
  name: '',
  terms: [],
  description: '',
  deprecated: '',
  ...meta
})

function pack(
  name: string,
  subsets: Record<string, string[]>,
  extra: Partial<PackSummary> = {},
  metas: Record<string, Record<string, IconMeta>> = {}
): PackSummary {
  return {
    folder: name,
    meta: { name, description: '', ifMissing: '', version: '' },
    subsets: Object.entries(subsets).map(([folder, icons]) => ({
      folder,
      meta: { name: folder, description: '' },
      iconCount: icons.length,
      icons,
      iconMeta: metas[folder] ?? {}
    })),
    iconCount: Object.values(subsets).flat().length,
    duplicateOf: null,
    problems: [],
    ...extra
  }
}

const many = Array.from({ length: 70 }, (_, i) => `Icon${String(i).padStart(2, '0')}.svg`)
const AWS = pack('AWS', { Compute: ['EC2.svg', 'Lambda.svg'], Storage: ['S3.svg'], Many: many })

describe('which icons the search shows', () => {
  const storage = AWS.subsets[1]
  it('shows everything without a query, and the icons whose name has it with one', () => {
    expect(matchingIcons(AWS, AWS.subsets[0], '')).toEqual(['EC2.svg', 'Lambda.svg'])
    expect(matchingIcons(AWS, AWS.subsets[0], ' LAM ')).toEqual(['Lambda.svg'])
    expect(matchingIcons(AWS, AWS.subsets[0], 'zzz')).toEqual([])
  })
  it('shows the whole subset or pack that is named', () => {
    expect(matchingIcons(AWS, storage, 'stor')).toEqual(['S3.svg'])
    expect(matchingIcons(AWS, AWS.subsets[0], 'aws')).toEqual(['EC2.svg', 'Lambda.svg'])
  })
  it('leaves out a second folder that gives a pack the same name', () => {
    const copy = pack('AWS', {}, { duplicateOf: 'AWS' })
    expect(usablePacks([AWS, copy])).toEqual([AWS])
  })
})

describe('the search by words, names and terms', () => {
  const amazon = pack(
    'AWS Architecture',
    {
      Compute: ['Amazon-EC2.svg', 'Amazon-EC2_Instance.svg', 'AWS-Lambda.svg'],
      Storage: ['Amazon-S3.svg']
    },
    {},
    {
      Compute: {
        'Amazon-EC2.svg': iconMeta({ name: 'Amazon EC2', terms: ['virtual machine', 'VM'] }),
        'AWS-Lambda.svg': iconMeta({
          description: 'Runs code on demand',
          deprecated: 'Use Lambda v2'
        })
      }
    }
  )
  const compute = amazon.subsets[0]
  const found = (query: string, subset = compute): string[] => matchingIcons(amazon, subset, query)

  it('wants every word, in any order, and reads - and _ as spaces', () => {
    expect(found('ec2 inst')).toEqual(['Amazon-EC2_Instance.svg'])
    expect(found('instance EC2')).toEqual(['Amazon-EC2_Instance.svg'])
    expect(found('amazon ec2')).toEqual(['Amazon-EC2.svg', 'Amazon-EC2_Instance.svg'])
    expect(found('ec2-inst')).toEqual(['Amazon-EC2_Instance.svg'])
    expect(found('ec2 lambda')).toEqual([])
  })
  it('counts the names of the pack and the subset as words', () => {
    expect(found('compute lambda')).toEqual(['AWS-Lambda.svg'])
    expect(found('compute lambda', amazon.subsets[1])).toEqual([])
    expect(found('architecture storage s3', amazon.subsets[1])).toEqual(['Amazon-S3.svg'])
  })
  it('finds an icon by its terms, description and deprecation', () => {
    expect(found('virtual machine')).toEqual(['Amazon-EC2.svg'])
    expect(found('vm')).toEqual(['Amazon-EC2.svg'])
    expect(found('on demand')).toEqual(['AWS-Lambda.svg'])
    expect(found('deprecated')).toEqual(['AWS-Lambda.svg'])
    expect(found('lambda v2')).toEqual(['AWS-Lambda.svg'])
  })
  it('keeps the file name searchable when the icon has a name of its own', () => {
    const renamed = pack(
      'P',
      { S: ['a-b.svg'] },
      {},
      { S: { 'a-b.svg': iconMeta({ name: 'Gateway' }) } }
    )
    expect(matchingIcons(renamed, renamed.subsets[0], 'gateway')).toEqual(['a-b.svg'])
    expect(matchingIcons(renamed, renamed.subsets[0], 'a b')).toEqual(['a-b.svg'])
  })
  it('names an icon and its tooltip from its metadata', () => {
    const meta = iconMeta({ name: 'EC2 instance', description: 'A server', deprecated: 'Use X' })
    expect(iconLabel('Amazon-EC2.svg', meta)).toBe('EC2 instance')
    expect(iconLabel('Amazon-EC2.svg', undefined)).toBe('Amazon-EC2')
    expect(iconTooltip('Amazon-EC2.svg', undefined)).toBe('Amazon-EC2')
    expect(iconTooltip('Amazon-EC2.svg', meta)).toBe(
      'EC2 instance\nFile: Amazon-EC2\nA server\nDeprecated: Use X'
    )
  })
})

let list: PackList
const open = vi.fn()

beforeEach(() => {
  list = { folder: '/packs', packs: [AWS], tablerVersion: '' }
  open.mockReset()
  ;(window as unknown as { api: object }).api = {
    listIconPacks: () => Promise.resolve(list),
    onIconPacksChanged: () => () => {},
    openIconPackManager: open,
    readInstalledIcon: () => Promise.resolve({ ok: true, svg: SVG })
  }
})
afterEach(cleanup)

const headers = (): string[] =>
  screen.queryAllByRole('button', { expanded: false }).map((b) => b.textContent ?? '')

describe('the installed packs in the icon browser', () => {
  it('shows a closed section per pack, and opens a pack and then a subset', async () => {
    render(<InstalledIconSections query="" onPick={() => {}} />)
    const pack = await screen.findByRole('button', { name: /AWS/ })
    expect(pack.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(pack)
    const compute = screen.getByRole('button', { name: /Compute/ })
    expect(headers().some((h) => h.includes('Compute'))).toBe(true)
    expect(document.querySelector('.icon-browser-grid')).toBeNull()
    fireEvent.click(compute)
    expect(document.querySelectorAll('.icon-browser-grid button')).toHaveLength(2)
  })

  it('picks the icon with the pack name and the path a diagram stores', async () => {
    const onPick = vi.fn()
    render(<InstalledIconSections query="" onPick={onPick} />)
    fireEvent.click(await screen.findByRole('button', { name: /AWS/ }))
    fireEvent.click(screen.getByRole('button', { name: /Compute/ }))
    fireEvent.click(screen.getByTitle('Lambda'))
    expect(onPick).toHaveBeenCalledWith({
      source: 'installed',
      pack: 'AWS',
      path: 'Compute/Lambda.svg'
    })
  })

  it('opens what matches a search and hides what does not', async () => {
    render(<InstalledIconSections query="s3" onPick={() => {}} />)
    await screen.findByRole('button', { name: /AWS/ })
    expect(screen.getByRole('button', { name: /Storage/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Compute/ })).toBeNull()
    expect(screen.getByTitle('S3')).toBeTruthy()
  })

  it('draws a window onto a long subset and the rest on request', async () => {
    render(<InstalledIconSections query="" onPick={() => {}} />)
    fireEvent.click(await screen.findByRole('button', { name: /AWS/ }))
    fireEvent.click(screen.getByRole('button', { name: /Many/ }))
    expect(document.querySelectorAll('.icon-browser-grid button')).toHaveLength(60)
    fireEvent.click(screen.getByRole('button', { name: 'Show all 70' }))
    expect(document.querySelectorAll('.icon-browser-grid button')).toHaveLength(70)
  })

  it('marks a deprecated icon and says why in its tooltip', async () => {
    list = {
      folder: '/packs',
      tablerVersion: '',
      packs: [
        pack(
          'Acme',
          { Core: ['old.svg', 'new.svg'] },
          {},
          { Core: { 'old.svg': iconMeta({ name: 'Old logo', deprecated: 'Use new' }) } }
        )
      ]
    }
    render(<InstalledIconSections query="logo" onPick={() => {}} />)
    const cell = await screen.findByTitle(/Old logo/)
    expect(cell.title).toContain('Deprecated: Use new')
    expect(cell.querySelector('.icon-deprecated-mark')).not.toBeNull()
    expect(document.querySelectorAll('.icon-deprecated-mark')).toHaveLength(1)
  })

  it('draws the icons it shows from the pack', async () => {
    render(<InstalledIconSections query="ec2" onPick={() => {}} />)
    await waitFor(() => expect(document.querySelector('.icon-browser-grid svg')).not.toBeNull())
  })

  it('offers the manager, and says when there is nothing installed', async () => {
    list = { folder: '/packs', packs: [], tablerVersion: '' }
    render(<InstalledIconSections query="" onPick={() => {}} />)
    const button = await screen.findByRole('button', { name: 'Install an icon pack…' })
    fireEvent.click(button)
    expect(open).toHaveBeenCalledOnce()
  })
})
