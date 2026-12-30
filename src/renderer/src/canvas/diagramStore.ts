import type { SetStateAction } from 'react'
import type { Edge, Node } from '@xyflow/react'
import type {
  DiagramSecurity,
  EdgeDirectionSet,
  EdgeLabelBackground,
  GravityPreset,
  HighlightDefinition,
  JsonValue,
  LegendEntry,
  RequiredTagDefinition,
  Story,
  VisibilitySet
} from '@shared/diagram'

// Everything of the open diagram that is saved in its file, held in one place outside React, so that
// a write is applied at once and only once.
export interface DiagramState {
  nodes: Node[]
  edges: Edge[]
  metadata: Record<string, JsonValue>
  requiredTags: RequiredTagDefinition[]
  highlights: HighlightDefinition[]
  legend: LegendEntry[]
  gravityPresets: GravityPreset[]
  maxConnectionPointsPerSide: number | undefined
  fontFamily: string | undefined
  edgeLabelBackground: EdgeLabelBackground | undefined
  edgeDirectionSets: EdgeDirectionSet[]
  activeEdgeDirectionSetId: string | undefined
  security: DiagramSecurity
  visibilitySets: VisibilitySet[]
  stories: Story[]
}

export function emptyDiagramState(): DiagramState {
  return {
    nodes: [],
    edges: [],
    metadata: {},
    requiredTags: [],
    highlights: [],
    legend: [],
    gravityPresets: [],
    maxConnectionPointsPerSide: undefined,
    fontFamily: undefined,
    edgeLabelBackground: undefined,
    edgeDirectionSets: [],
    activeEdgeDirectionSetId: undefined,
    security: { threats: [], matrixEntityIds: [] },
    visibilitySets: [],
    stories: []
  }
}

export interface DiagramStore {
  get: () => DiagramState
  subscribe: (listener: () => void) => () => void
  set: <K extends keyof DiagramState>(key: K, action: SetStateAction<DiagramState[K]>) => void
  // For writes that follow from another change, or are not a change to the diagram.
  quietly: (writes: () => void) => void
}

export function createDiagramStore(): DiagramStore {
  let state = emptyDiagramState()
  const listeners = new Set<() => void>()

  return {
    get: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set: (key, action) => {
      const previous = state[key]
      const value =
        typeof action === 'function' ? (action as (p: unknown) => unknown)(previous) : action
      if (Object.is(value, previous)) return
      // Read `state` again: the updater may itself have written another field.
      state = { ...state, [key]: value }
      for (const listener of listeners) listener()
    },
    quietly: (writes) => writes()
  }
}
