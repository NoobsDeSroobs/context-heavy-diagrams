import type { DiagramState, Version } from '../canvas/diagramStore'
import { describeNote, describeVersion } from './describeVersion'

// How a step is listed: in the History panel, and where two of them are picked to compare.

// Read once for a pair of versions: the list is drawn again at every change, a drag included.
const told = new WeakMap<DiagramState, { from: DiagramState; words: string }>()

export function wordsFor({ state, made }: Version): string {
  if (!made) return 'Start of history'
  if (made.note) return describeNote(state, made.note)
  if (made.fields.length === 0) return 'Changing…'
  const known = told.get(state)
  if (known && known.from === made.from) return known.words
  const words = describeVersion(made.from, state, made.fields)
  told.set(state, { from: made.from, words })
  return words
}

export const timeOf = (at: number): string =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
