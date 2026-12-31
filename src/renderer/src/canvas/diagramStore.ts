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
import {
  adjustment,
  changedFields,
  restoreState,
  sameField,
  selectionKey,
  type DiagramField
} from './savedState'
import { UNDO_STEPS } from '@shared/preferences/preferences'

// Everything of the open diagram that is saved in its file, held in one place outside React, so that
// a write is applied at once and only once, and so that the store can keep the undo history itself:
// a step is whatever one action changed.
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

// Adjusting the same elements again within this long goes on with the last step.
export const BURST_MS = 5000

export interface HistoryState {
  canUndo: boolean
  canRedo: boolean
}

export interface DiagramStore {
  get: () => DiagramState
  subscribe: (listener: () => void) => () => void
  set: <K extends keyof DiagramState>(key: K, action: SetStateAction<DiagramState[K]>) => void
  // For writes that follow from another change, or are not a change to the diagram: no step.
  quietly: (writes: () => void) => void
  // Everything written between the two is one step, however long it takes. A write outside a
  // gesture belongs to a step that closes when the running task ends.
  begin: () => void
  end: () => void
  // The same for a field being edited, which a gesture started meanwhile takes over from. `alive`
  // says whether the field is still there: a removed one never says that it is done.
  hold: (alive: () => boolean) => void
  release: () => void
  history: () => HistoryState
  undo: () => void
  redo: () => void
  clearHistory: () => void
  // How many steps are kept. A lower number applies from the next step, so that a number half
  // typed in Preferences drops nothing.
  setLimit: (steps: number) => void
  // Puts another reading of the file in place. With `step`, a reload, that is one step to undo,
  // and the hooks follow it; without, another diagram was opened and the history starts empty.
  replace: (writes: () => void, step?: StepHooks) => void
  // Writes as a step of its own, apart from whatever is being edited, and tells the hooks when it
  // is undone and redone.
  record: (writes: () => void, hooks: StepHooks) => void
  // Changes the elements of every step, for what has happened outside the diagram and cannot be
  // undone.
  amend: (rewrite: (nodes: Node[]) => Node[]) => void
  // Called when the diagram is changed by a step, an undo or a redo.
  onEdit: (listener: () => void) => () => void
}

// What has to happen outside the store when a step is undone and redone.
export interface StepHooks {
  undone: () => void
  redone: () => void
}

// One step: the state on the other side of it, and what it changed.
interface Entry {
  state: DiagramState
  fields: DiagramField[]
  hooks?: StepHooks
}

export function createDiagramStore(now: () => number = Date.now): DiagramStore {
  let state = emptyDiagramState()
  let limit = UNDO_STEPS.default
  let past: Entry[] = []
  let future: Entry[] = []
  // The step being written: what to go back to, and the redo to give back if it changes nothing.
  let step: { before: DiagramState; redo: Entry[] } | null = null
  // The last step, while another adjustment can still join it.
  let burst: { adjusted: string; at: number; selection: string } | null = null
  let gesture: 'gesture' | 'held' | null = null
  let stillHeld: () => boolean = () => true
  let quiet = 0
  // The state before the first write of the running task, so that a selection changed on the way
  // to an edit is undone with it.
  let taskStart: DiagramState | null = null
  let closing = false
  let flags: HistoryState = { canUndo: false, canRedo: false }
  const listeners = new Set<() => void>()
  const editListeners = new Set<() => void>()

  const notify = (): void => {
    const canUndo = past.length > 0
    const canRedo = future.length > 0
    if (canUndo !== flags.canUndo || canRedo !== flags.canRedo) flags = { canUndo, canRedo }
    for (const listener of listeners) listener()
  }
  const edited = (): void => {
    for (const listener of editListeners) listener()
  }

  // Settles the step being written: nothing changed (and redo comes back), more of the last one, or
  // a step of its own.
  const close = (): void => {
    if (!step) return
    const { before, redo } = step
    step = null
    taskStart = null
    past = past.slice(0, -1)
    const fields = changedFields(before, state)
    if (fields.length === 0) {
      future = redo
      notify()
      return
    }
    const adjusted = adjustment(before, state)
    const joins =
      burst !== null &&
      adjusted === burst.adjusted &&
      now() - burst.at < BURST_MS &&
      past.length > 0
    if (joins) {
      const first = past[past.length - 1].state
      const whole = changedFields(first, state)
      past = past.slice(0, -1)
      if (whole.length > 0) past = [...past, { state: first, fields: whole }]
    } else {
      past = [...past, { state: before, fields }].slice(-limit)
    }
    burst = adjusted === null ? null : { adjusted, at: now(), selection: selectionKey(state) }
    notify()
  }
  // Called after the subscribers, so that what they write in answer comes before the step closes.
  const closeWithTask = (): void => {
    if (closing) return
    closing = true
    queueMicrotask(() => {
      closing = false
      if (!gesture) close()
      taskStart = null
    })
  }
  const stop = (): void => {
    gesture = null
    close()
    burst = null
  }
  const move = (from: Entry[], to: Entry[]): [Entry[], Entry[]] => {
    const entry = from[from.length - 1]
    const left = state
    state = restoreState(entry.state, state, entry.fields)
    return [from.slice(0, -1), [...to, { ...entry, state: left }]]
  }
  const forget = (): void => {
    past = []
    future = []
    step = null
    burst = null
    gesture = null
    taskStart = null
  }

  return {
    get: () => state,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set: (key, action) => {
      if (gesture === 'held' && !stillHeld()) {
        gesture = null
        close()
      }
      const value =
        typeof action === 'function'
          ? (action as (p: unknown) => unknown)(state[key])
          : (action as unknown)
      // Read `state` only now: the updater may itself have written another field.
      if (Object.is(value, state[key])) return
      const previous = state
      state = { ...state, [key]: value }
      if (quiet > 0) {
        taskStart = null
        notify()
        return
      }
      taskStart ??= previous
      const changed = !sameField(key, previous, state)
      if (changed) {
        if (!step) {
          step = { before: taskStart, redo: future }
          // Listed at once, so that Undo is offered while the gesture is still going.
          past = [...past, { state: taskStart, fields: [] }]
          future = []
        }
        edited()
      } else if (burst && (key === 'nodes' || key === 'edges')) {
        // Selecting something else ends the burst, also when the first selection comes back.
        if (selectionKey(state) !== burst.selection) burst = null
      }
      notify()
      closeWithTask()
    },
    quietly: (writes) => {
      quiet++
      try {
        writes()
      } finally {
        quiet--
      }
    },
    begin: () => {
      if (gesture === 'gesture') return
      close()
      gesture = 'gesture'
    },
    end: () => {
      if (gesture !== 'gesture') return
      gesture = null
      closeWithTask()
    },
    hold: (alive) => {
      if (gesture === 'gesture') return
      // Holding what is held already goes on with its step.
      if (gesture === null) close()
      gesture = 'held'
      stillHeld = alive
    },
    release: () => {
      if (gesture !== 'held') return
      gesture = null
      closeWithTask()
    },
    history: () => flags,
    undo: () => {
      stop()
      if (past.length === 0) return
      past[past.length - 1].hooks?.undone()
      ;[past, future] = move(past, future)
      edited()
      notify()
    },
    redo: () => {
      stop()
      if (future.length === 0) return
      future[future.length - 1].hooks?.redone()
      ;[future, past] = move(future, past)
      edited()
      notify()
    },
    record: (writes, hooks) => {
      const during = gesture
      stop()
      taskStart = null
      const before = state
      writes()
      close()
      const last = past.at(-1)
      if (last?.state === before) past = [...past.slice(0, -1), { ...last, hooks }]
      gesture = during
    },
    amend: (rewrite) => {
      const amended = (of: DiagramState): DiagramState => {
        const nodes = rewrite(of.nodes)
        return nodes === of.nodes ? of : { ...of, nodes }
      }
      past = past.map((entry) => ({ ...entry, state: amended(entry.state) }))
      future = future.map((entry) => ({ ...entry, state: amended(entry.state) }))
      if (step) step = { ...step, before: amended(step.before) }
    },
    clearHistory: () => {
      forget()
      notify()
    },
    setLimit: (steps) => {
      limit = steps
    },
    replace: (writes, hooks) => {
      stop()
      const before = state
      quiet++
      try {
        writes()
      } finally {
        quiet--
      }
      if (!hooks) {
        forget()
      } else {
        const fields = changedFields(before, state)
        // Reading back the same diagram is nothing to undo, and keeps redo.
        if (fields.length > 0) {
          past = [...past, { state: before, fields, hooks }].slice(-limit)
          future = []
        }
        taskStart = null
      }
      notify()
    },
    onEdit: (listener) => {
      editListeners.add(listener)
      return () => editListeners.delete(listener)
    }
  }
}
