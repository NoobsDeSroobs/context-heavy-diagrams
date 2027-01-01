// A panel that fades would hide a popup drawn inside it (ui/scroll-edges.css).
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import StylePicker from './StylePicker'

afterEach(cleanup)

it('draws the line style picker outside whatever opened it', () => {
  const { container } = render(
    <StylePicker anchorRect={new DOMRect()} onPick={vi.fn()} onClose={vi.fn()} />
  )
  expect(container.querySelector('.icon-picker')).toBeNull()
  expect(document.body.querySelector('.icon-picker')).toBeTruthy()
})
