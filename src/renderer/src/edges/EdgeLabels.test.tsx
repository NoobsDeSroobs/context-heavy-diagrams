import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ReactFlow, ReactFlowProvider } from '@xyflow/react'
import { EdgeLabels, EdgeLabelTargetProvider } from './EdgeLabels'

afterEach(cleanup)

describe('EdgeLabels', () => {
  it('draws into the canvas label layer, found once by the provider', () => {
    const { getByTestId, container } = render(
      <ReactFlowProvider>
        <EdgeLabelTargetProvider>
          <ReactFlow nodes={[]} edges={[]} />
          <EdgeLabels>
            <span data-testid="label" />
          </EdgeLabels>
        </EdgeLabelTargetProvider>
      </ReactFlowProvider>
    )
    const layer = container.querySelector('.react-flow__edgelabel-renderer')
    expect(layer).not.toBeNull()
    expect(layer?.contains(getByTestId('label'))).toBe(true)
  })

  it('falls back to the library renderer where there is no provider', () => {
    const { getByTestId, container } = render(
      <ReactFlowProvider>
        <ReactFlow nodes={[]} edges={[]} />
        <EdgeLabels>
          <span data-testid="label" />
        </EdgeLabels>
      </ReactFlowProvider>
    )
    const layer = container.querySelector('.react-flow__edgelabel-renderer')
    expect(layer?.contains(getByTestId('label'))).toBe(true)
  })
})
