import { act, cleanup, fireEvent, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fill, menu, open } from './undoFixtures'

// The history panel: the steps, going to one of them, and pinning.

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const panel = (): HTMLElement => document.querySelector('.history-panel') as HTMLElement
const list = (name: string): HTMLElement => within(panel()).getByRole('list', { name })
const words = (): string[] =>
  [...list('Steps').querySelectorAll('.history-words')].map((el) => el.textContent ?? '')
const click = (name: string | RegExp): boolean =>
  fireEvent.click(within(panel()).getByRole('button', { name }))

const rename = async (from: string, to: string): Promise<void> => {
  fireEvent.doubleClick(within(canvas()).getByText(from))
  fill(document.querySelector('.react-flow__node textarea') as Element, to)
  await act(async () => {})
}
const canvas = (): HTMLElement => document.querySelector('.react-flow') as HTMLElement
const shows = (label: string): boolean => within(canvas()).queryByText(label) !== null

describe('the history panel', () => {
  it('lists the steps and goes to the one picked', async () => {
    await open()
    menu('Edit', 'History…')
    expect(words()).toEqual(['Start of history'])

    await rename('Billing', 'Invoicing')
    await rename('Ticketing', 'Support')
    expect(words()).toEqual([
      'Renamed “Ticketing” to “Support”',
      'Renamed “Billing” to “Invoicing”',
      'Start of history'
    ])

    click(/^Start of history/)
    await act(async () => {})
    expect(shows('Billing') && shows('Ticketing')).toBe(true)
    click(/^Renamed “Ticketing”/)
    await act(async () => {})
    expect(shows('Invoicing') && shows('Support')).toBe(true)
  })

  it('pins a step, and drops the pin with the step when a change is made before it', async () => {
    await open()
    menu('Edit', 'History…')
    await rename('Billing', 'Invoicing')
    const pin = (): HTMLElement =>
      within(panel()).getByRole('button', { name: 'Pin: Renamed “Billing” to “Invoicing”' })

    const count = (): string | null | undefined =>
      panel().querySelector('.history-count')?.textContent

    expect(count()).toBe('1 / 100')
    fireEvent.click(pin())
    expect(pin().getAttribute('aria-pressed')).toBe('true')
    expect(count()).toBe('0 / 100')

    click(/^Start of history/)
    await act(async () => {})
    expect(pin().getAttribute('aria-pressed')).toBe('true')
    await rename('Ticketing', 'Support')
    expect(words()).toEqual(['Renamed “Ticketing” to “Support”', 'Start of history'])
  })
})
