import type { ReactFlowInstance } from '@xyflow/react'
import { afterEach, expect, it, vi } from 'vitest'
import { showStep } from './showStep'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

// With nowhere to move the view to, the React Flow instance is not used.
const flashOnly = (): void => showStep({} as ReactFlowInstance, { flash: ['a'], seen: [], now: [] })

it('flashes the elements once they have had time to be drawn', () => {
  vi.useFakeTimers()
  document.body.innerHTML =
    '<div class="react-flow"><div class="react-flow__node" data-id="a"></div></div>'
  const node = document.querySelector<HTMLElement>('.react-flow__node')!
  node.animate = vi.fn()
  flashOnly()
  vi.runAllTimers()
  expect(node.animate).toHaveBeenCalledOnce()
})

it('a flash still waiting when the page is gone does nothing', () => {
  vi.useFakeTimers()
  document.body.innerHTML = '<div class="react-flow"></div>'
  flashOnly()
  vi.stubGlobal('document', undefined)
  expect(() => vi.runAllTimers()).not.toThrow()
})
