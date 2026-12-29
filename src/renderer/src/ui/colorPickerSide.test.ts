import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COLOR_PICKER_WIDTH, openColorPickersTowardsCentre } from './colorPickerSide'

describe('openColorPickersTowardsCentre', () => {
  let remove: () => void

  beforeEach(() => {
    vi.useFakeTimers()
    remove = openColorPickersTowardsCentre()
  })

  afterEach(() => {
    remove()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  function swatchAt(left: number): HTMLInputElement {
    const input = document.createElement('input')
    input.type = 'color'
    input.getBoundingClientRect = () => ({ left, width: 22 }) as DOMRect
    document.body.append(input)
    return input
  }

  it('stretches a swatch in the right half leftwards while the picker opens', () => {
    const input = swatchAt(window.innerWidth - 40)
    input.click()
    expect(input.style.width).toBe(`${COLOR_PICKER_WIDTH}px`)
    expect(input.style.marginLeft).toBe(`${22 - COLOR_PICKER_WIDTH}px`)
    vi.runAllTimers()
    expect(input.hasAttribute('style')).toBe(false)
  })

  it('leaves a swatch in the left half as it is', () => {
    const input = swatchAt(20)
    input.click()
    expect(input.hasAttribute('style')).toBe(false)
  })
})
