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
  sameInFile,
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
  // The set the edges are shown in, a way of looking at the diagram, and the one it opens with,
  // which the file holds (as `activeEdgeDirectionSetId`).
  activeEdgeDirectionSetId: string | undefined
  defaultEdgeDirectionSetId: string | undefined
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
    defaultEdgeDirectionSetId: undefined,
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

// Why a write takes no undo step, which says whether it leaves the file behind.
export type Quiet =
  // Follows from another change, as points carried along do: the file is to hold it.
  | 'follows'
  // Another way of looking at the diagram, or of selecting in it.
  | 'view'
  // Read from the file, or just written to it.
  | 'file'

export interface DiagramStore {
  get: () => DiagramState
  subscribe: (listener: () => void) => () => void
  set: <K extends keyof DiagramState>(key: K, action: SetStateAction<DiagramState[K]>) => void
  // Writes that are no step to undo.
  quietly: (why: Quiet, writes: () => void) => void
  // Whether the diagram holds what its file does not. Note text has a mark of its own.
  unsaved: () => boolean
  // The file is known to differ: what opening repaired, or a recovered copy.
  differs: () => void
  // Counts the writes that left the file behind, so that a save can tell whether one came while it
  // ran.
  revision: () => number
  // The file now holds the diagram.
  written: () => void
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
  // A step for a note's text, which is kept beside the diagram: nothing in the diagram changes,
  // and the hooks do the work. Answers with a way to take the step back, for text that ends where it
  // started: redo comes back with it, and nothing happens once the history has moved on.
  aside: (note: NoteStep, hooks: StepHooks) => () => void
  // Changes the elements of every step, for what has happened outside the diagram and cannot be
  // undone.
  amend: (rewrite: (nodes: Node[]) => Node[]) => void
  // Every version that can be gone to. The same object until something changes.
  versions: () => Versions
  // Undoes or redoes until the version at `index` of the list is the diagram.
  goTo: (index: number) => void
  // A version in full, by its point, with the way from it to the present one and what was done to
  // note text on that way. Null when the history no longer has it.
  toPresent: (point: number) => ToPresent | null
  // Keeps a version from being dropped as too old, and nothing else: a change made after an undo
  // still removes what was ahead, pinned or not.
  pin: (point: number, pinned: boolean) => void
  // Ends the step being made, so that the diagram as read now stays one version. Answers with that
  // version's point.
  settle: () => number
  // Marks the version a file now holds: the present one, or the one at `point`.
  saved: (point?: number) => void
}

// The note a step changed, whether its text came from the file, and the text on either side.
// `after` follows the typing while the step is being written.
export interface NoteStep {
  nodeId: string
  reloaded: boolean
  before: string
  after: string
}

// The way from a version of the history to the present one.
export interface ToPresent {
  // The version asked for.
  base: DiagramState
  // Every version from `base` to the present one, both included.
  path: DiagramState[]
  // In that order too: `before` is on the side of `base`, also where the way there is a redo.
  notes: NoteStep[]
}

// What tells a version apart and how it was made. It stays with the version as the history is walked.
interface Mark {
  // Tells versions apart, also after the history has dropped some.
  point: number
  // The same for two versions that hold the same diagram: a step for note text keeps the one before.
  diagram: number
  at: number
  // The version the step that made it started from, and what that step changed (nothing yet while
  // the step is being made). Null where the history starts.
  made: { from: DiagramState; fields: DiagramField[]; note?: NoteStep } | null
}

// One version of the diagram in the history.
export interface Version extends Mark {
  state: DiagramState
  pinned: boolean
  // What the last save wrote, or a file was read as.
  saved: boolean
}

export interface Versions {
  // Oldest first.
  list: Version[]
  // The place of the diagram as it is now.
  current: number
}

// What has to happen outside the store when a step is undone and redone.
export interface StepHooks {
  undone: () => void
  redone: () => void
}

// One step: the version on the other side of it, and what it changed.
interface Entry extends Mark {
  state: DiagramState
  fields: DiagramField[]
  hooks?: StepHooks
  // The note text the step changed. More than one once a dropped step has joined it.
  notes?: NoteStep[]
}

// The hooks of two steps that have become one, the older one first.
const both = (older?: StepHooks, newer?: StepHooks): StepHooks | undefined => {
  if (!older || !newer) return older ?? newer
  return {
    undone: () => {
      newer.undone()
      older.undone()
    },
    redone: () => {
      older.redone()
      newer.redone()
    }
  }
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
  let quiet: Quiet | null = null
  let unsaved = false
  let revision = 0
  // The state before the first write of the running task, so that a selection changed on the way
  // to an edit is undone with it.
  let taskStart: DiagramState | null = null
  let closing = false
  let flags: HistoryState = { canUndo: false, canRedo: false }
  // The version the diagram is now.
  let points = 0
  let mark: Mark = { point: 0, diagram: 0, at: now(), made: null }
  const pins = new Set<number>()
  let lastSave: number | null = null
  // The `diagram` of the version the file holds, and whether something with no version of its own
  // has left the file behind since.
  let onFile: number | null = null
  let strayed = false
  let view: Versions | null = null
  const listeners = new Set<() => void>()

  const notify = (): void => {
    view = null
    const canUndo = past.length > 0
    const canRedo = future.length > 0
    if (canUndo !== flags.canUndo || canRedo !== flags.canRedo) flags = { canUndo, canRedo }
    for (const listener of listeners) listener()
  }
  const touch = (): void => {
    unsaved = true
    revision++
  }
  // The version left behind, as the step to or from it.
  const leaving = (of: DiagramState, fields: DiagramField[]): Entry => ({
    ...mark,
    state: of,
    fields
  })
  const arrive = ({ point, diagram, at, made }: Mark): void => {
    mark = { point, diagram, at, made }
  }
  // A change that is no step: where the file holds the present version, it no longer does.
  const stray = (): void => {
    if (mark.diagram === onFile) strayed = true
  }
  // After an undo or a redo, the diagram is unsaved unless it is the version the file holds.
  const walked = (fields: DiagramField[]): void => {
    // A note's text is not the diagram: its own unsaved mark covers it.
    if (fields.length === 0) return
    touch()
    unsaved = strayed || mark.diagram !== onFile
  }
  // Drops the oldest steps over the limit. A pinned version stays, and takes over what the step
  // dropped after it did, so that one undo still goes all the way back to it.
  const trim = (entries: Entry[]): Entry[] => {
    let over = entries.filter((entry) => !pins.has(entry.point)).length - limit
    if (over <= 0) return entries
    const kept: Entry[] = []
    for (const entry of entries) {
      if (over <= 0 || pins.has(entry.point)) {
        kept.push(entry)
        continue
      }
      over--
      const older = kept.pop()
      if (!older) continue
      kept.push({
        ...older,
        fields: [...new Set([...older.fields, ...entry.fields])],
        hooks: both(older.hooks, entry.hooks),
        notes: [...(older.notes ?? []), ...(entry.notes ?? [])]
      })
    }
    return kept
  }

  // Settles the step being written: nothing changed (and redo comes back), more of the last one, or
  // a step of its own.
  const close = (): void => {
    if (!step) return
    const { before, redo } = step
    step = null
    taskStart = null
    const opened = past[past.length - 1]
    past = past.slice(0, -1)
    const fields = changedFields(before, state)
    if (fields.length === 0) {
      future = redo
      arrive(opened)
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
      const first = past[past.length - 1]
      const whole = changedFields(first.state, state)
      past = past.slice(0, -1)
      if (whole.length > 0) {
        past = [...past, { ...first, fields: whole }]
        mark = { ...mark, at: now(), made: { from: first.state, fields: whole } }
      } else arrive(first)
    } else {
      mark = { ...mark, at: now(), made: { from: before, fields } }
      past = trim([...past, { ...opened, fields }])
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
    const left = { ...entry, ...leaving(state, entry.fields) }
    state = restoreState(entry.state, state, entry.fields)
    arrive(entry)
    return [from.slice(0, -1), [...to, left]]
  }
  const forget = (): void => {
    past = []
    future = []
    step = null
    burst = null
    gesture = null
    taskStart = null
    pins.clear()
    lastSave = null
    onFile = null
    mark = { point: ++points, diagram: points, at: now(), made: null }
  }
  const undo = (): void => {
    stop()
    if (past.length === 0) return
    const { hooks, fields } = past[past.length - 1]
    hooks?.undone()
    ;[past, future] = move(past, future)
    walked(fields)
    notify()
  }
  const redo = (): void => {
    stop()
    if (future.length === 0) return
    const { hooks, fields } = future[future.length - 1]
    hooks?.redone()
    ;[future, past] = move(future, past)
    walked(fields)
    notify()
  }

  const saved = (point = mark.point): void => {
    lastSave = point
    onFile = [...past, ...future, mark].find((v) => v.point === point)?.diagram ?? null
    notify()
  }

  const build = (): Versions => ({
    list: [...past, { ...mark, state }, ...[...future].reverse()].map(
      ({ point, diagram, at, made, state }) => ({
        point,
        diagram,
        at,
        made,
        state,
        pinned: pins.has(point),
        saved: point === lastSave
      })
    ),
    current: past.length
  })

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
      if (quiet !== null) {
        if (quiet === 'follows' && !sameInFile(key, previous, state)) {
          touch()
          stray()
        }
        taskStart = null
        notify()
        return
      }
      taskStart ??= previous
      const changed = !sameField(key, previous, state)
      if (!sameInFile(key, previous, state)) {
        touch()
        // Saved, but no step: what the matrix hides.
        if (!changed) stray()
      }
      if (changed) {
        if (!step) {
          step = { before: taskStart, redo: future }
          // Listed at once, so that Undo is offered while the gesture is still going.
          past = [...past, leaving(taskStart, [])]
          mark = {
            point: ++points,
            diagram: points,
            at: mark.at,
            made: { from: taskStart, fields: [] }
          }
          future = []
        }
      } else if (burst && (key === 'nodes' || key === 'edges')) {
        // Selecting something else ends the burst, also when the first selection comes back.
        if (selectionKey(state) !== burst.selection) burst = null
      }
      notify()
      closeWithTask()
    },
    quietly: (why, writes) => {
      const outer = quiet
      quiet = why
      try {
        writes()
      } finally {
        quiet = outer
      }
    },
    unsaved: () => unsaved,
    differs: () => {
      strayed = true
      touch()
      notify()
    },
    revision: () => revision,
    written: () => {
      unsaved = false
      strayed = false
      notify()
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
    undo,
    redo,
    record: (writes, hooks) => {
      const during = gesture
      stop()
      taskStart = null
      const before = state
      writes()
      close()
      const last = past.at(-1)
      // Not the step of a note, which changes no field and has hooks of its own.
      if (last?.state === before && last.fields.length > 0) {
        past = [...past.slice(0, -1), { ...last, hooks }]
      }
      gesture = during
    },
    aside: (note, hooks) => {
      const during = gesture
      stop()
      const was = { past, future, mark }
      // A note read from its file is on disk, where the version it follows was.
      const onDisk = note.reloaded && mark.point === lastSave
      const added = trim([...past, { ...leaving(state, []), hooks, notes: [note] }])
      past = added
      future = []
      // The diagram is the one before; only the note's text is new.
      mark = { ...mark, point: ++points, at: now(), made: { from: state, fields: [], note } }
      gesture = during
      if (onDisk) saved()
      else notify()
      return () => {
        if (past !== added) return
        past = was.past
        future = was.future
        mark = was.mark
        notify()
      }
    },
    amend: (rewrite) => {
      const amended = (of: DiagramState): DiagramState => {
        const nodes = rewrite(of.nodes)
        return nodes === of.nodes ? of : { ...of, nodes }
      }
      // What a version was made from is rewritten too, so that the rewrite is not told as its step.
      const followed = <T extends Mark>(of: T): T =>
        of.made ? { ...of, made: { ...of.made, from: amended(of.made.from) } } : of
      past = past.map((entry) => ({ ...followed(entry), state: amended(entry.state) }))
      future = future.map((entry) => ({ ...followed(entry), state: amended(entry.state) }))
      mark = followed(mark)
      if (step) step = { ...step, before: amended(step.before) }
      view = null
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
      unsaved = false
      strayed = false
      const outer = quiet
      quiet = 'file'
      try {
        writes()
      } finally {
        quiet = outer
      }
      if (!hooks) {
        forget()
      } else {
        const fields = changedFields(before, state)
        // Reading back the same diagram is nothing to undo, and keeps redo.
        if (fields.length > 0) {
          past = trim([...past, { ...leaving(before, fields), hooks }])
          future = []
          mark = { point: ++points, diagram: points, at: now(), made: { from: before, fields } }
        }
        taskStart = null
      }
      notify()
    },
    versions: () => (view ??= build()),
    goTo: (index) => {
      stop()
      while (past.length > index && past.length > 0) undo()
      while (past.length < index && future.length > 0) redo()
    },
    toPresent: (point) => {
      const { list, current } = (view ??= build())
      const asked = list.findIndex((version) => version.point === point)
      if (asked < 0) return null
      const [from, to] = [Math.min(asked, current), Math.max(asked, current)]
      // The step from each version to the next: behind the present held with the version it
      // starts from, ahead of it with the version it leads to.
      const steps = [...past, ...[...future].reverse()]
      const base = list[asked].state
      const path = list.slice(from, to + 1).map((version) => version.state)
      const notes = steps.slice(from, to).flatMap((entry) => entry.notes ?? [])
      if (asked <= current) return { base, path, notes }
      return {
        base,
        path: path.reverse(),
        notes: notes.reverse().map((note) => ({ ...note, before: note.after, after: note.before }))
      }
    },
    pin: (point, pinned) => {
      // Ends the burst, so that the version pinned stays one of the steps.
      stop()
      if (pinned) pins.add(point)
      else pins.delete(point)
      notify()
    },
    settle: () => {
      stop()
      return mark.point
    },
    saved
  }
}
