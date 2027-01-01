import type { PullChange, PullSource, PushResult } from '@shared/tagging/cascade'

const list = (items: string[]): string => items.join(', ')
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

function skipped(external: string[], unreadable: string[]): string[] {
  return [
    ...(external.length > 0
      ? [`Left alone, outside this diagram's folder: ${list(external)}`]
      : []),
    ...(unreadable.length > 0 ? [`Could not be read: ${list(unreadable)}`] : [])
  ]
}

// One line per linked diagram saying what a push does (or did) to it.
export function pushLines(result: PushResult): string[] {
  const lines = result.children.map((child) => {
    const { path, tags, change, open, newer, textReferences, failed } = child
    if (failed) return `${path}: not written: ${failed}`
    if (tags.length === 0)
      return `${path}: nothing to push, every tag is None on the node linking to it`
    if (!change.changed) return `${path}: already up to date (${list(tags)})`
    const parts: string[] = []
    if (change.created.length > 0) parts.push(`adds ${list(change.created)}`)
    if (change.updated.length > 0) parts.push(`replaces ${list(change.updated)}`)
    if (change.reset > 0)
      parts.push(`resets ${count(change.reset, 'value', 'values')} to the default`)
    if (change.moved > 0)
      parts.push(`moves ${count(change.moved, 'free tag', 'free tags')} aside as "(demoted)"`)
    if (parts.length === 0) parts.push('fills in the tags on its elements')
    const warnings = [
      open && 'open in a window, perhaps with unsaved work',
      newer && 'saved by a newer version: what this one does not know can be lost',
      textReferences &&
        `text elements have no note or link, so these are removed: ${list(textReferences)}`
    ].filter(Boolean)
    const warning = warnings.length > 0 ? ` (${warnings.join('; ')})` : ''
    return `${path}: ${parts.join('; ')}${warning}`
  })
  return [...lines, ...skipped(result.external, result.unreadable)]
}

export const changedByPush = (result: PushResult): number =>
  result.children.filter((child) => child.change.changed).length

export const NO_UNDO = 'Undo does not take a push back: these files are written at once.'

// What a pull adds to this diagram's required tags.
export function pullLines(change: PullChange, source: PullSource): string[] {
  const lines = [
    ...change.added.map((key) => `Adds ${key}`),
    ...change.extended.map(({ key, values }) => `${key}: allows ${list(values)} as well`)
  ]
  if (lines.length === 0) {
    lines.push(
      source.children.length === 0
        ? 'No linked diagram could be read.'
        : 'Already covers every required tag of the linked diagrams.'
    )
  }
  return [...lines, ...skipped(source.external, source.unreadable)]
}
