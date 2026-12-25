// The words for a change, shared by the compare window and `chd diff` so the two describe it the
// same way. No I/O.

import {
  describeCount,
  type Classification,
  type CompareStatus,
  type ReviewItem
} from './classify.ts'
import type { CollectionChange } from './collections.ts'

export const STATUS_LABEL: Record<CompareStatus, string> = {
  added: 'Added',
  removed: 'Removed',
  links: 'Links or Notes changed',
  content: 'Modified',
  restyled: 'Restyled'
}

export function kindName(item: ReviewItem): string {
  return item.kind === 'node' ? 'element' : 'connection'
}

// "2 connections added with it": the connections that came or went together with an element.
export function withItNote(item: ReviewItem): string {
  const count = describeCount({ nodes: 0, edges: item.connections?.length ?? 0 })
  return `${count} ${item.change.status === 'removed' ? 'removed' : 'added'} with it`
}

export const MAX_ROW_LINES = 8

// What changed, one line each, for a row of the changes list: the lines of every changed field,
// the strongest field first. A long list is cut with a count; the hover card has all of it.
export function changeLines(item: ReviewItem): string[] {
  const { change } = item
  if (change.status === 'added') return [item.kind === 'node' ? 'Added' : 'Added connection']
  if (change.status === 'removed') return [item.kind === 'node' ? 'Removed' : 'Removed connection']
  const lines = change.fields.flatMap((f) => f.lines)
  if (lines.length === 0) return [STATUS_LABEL[change.status]]
  if (lines.length <= MAX_ROW_LINES) return lines
  return [
    ...lines.slice(0, MAX_ROW_LINES - 1),
    `…and ${lines.length - MAX_ROW_LINES + 1} more lines`
  ]
}

// A catalog or setting change the canvas cannot colour: "Palette: +Teal −Red ~Blue" or
// "Grid size: 10 → 20".
export function diagramLevelText(change: CollectionChange): string {
  if (change.setting) return `${change.name}: ${change.setting.before} → ${change.setting.after}`
  const parts = [
    change.added.length > 0 && `+${change.added.join(', ')}`,
    change.removed.length > 0 && `−${change.removed.join(', ')}`,
    change.changed.length > 0 && `~${change.changed.join(', ')}`
  ].filter(Boolean)
  return `${change.name}: ${parts.join(' ')}`
}

// What the drawing cannot show: catalog and setting changes, and edges that could not be drawn as
// the file has them.
export function diagramLevelNotices(c: Classification): string[] {
  const notices = c.diagramLevel.map(diagramLevelText)
  if (c.repairedEdges.size > 0) {
    notices.push(
      `${c.repairedEdges.size} edge(s) name a connection point their node does not have; drawn to the nearest one`
    )
  }
  if (c.danglingEdges.length > 0) {
    notices.push(
      `${c.danglingEdges.length} edge(s) lead to a node that does not exist and cannot be drawn`
    )
  }
  return notices
}

export type ReviewSection =
  'SECURITY' | 'LINKS AND NOTES' | 'MODIFIED' | 'RESTYLED' | 'REMOVED' | 'ADDED'

// Which heading an item sits under; the review order already keeps each heading together.
export function reviewSection(item: ReviewItem): ReviewSection {
  if (item.change.security) return 'SECURITY'
  switch (item.change.status) {
    case 'links':
      return 'LINKS AND NOTES'
    case 'content':
      return 'MODIFIED'
    case 'restyled':
      return 'RESTYLED'
    case 'removed':
      return 'REMOVED'
    default:
      return 'ADDED'
  }
}

export const MAX_CONNECTIONS_LISTED = 8

// An item as indented plain text: its name, what changed, and the connections that went with it.
export function itemLines(item: ReviewItem): string[] {
  const connections = item.connections ?? []
  const withIt = connections.length > 0 ? ` (${withItNote(item)})` : ''
  const lines = [`  ${kindName(item)} "${item.label}"${withIt}`]
  for (const field of item.change.fields) {
    for (const line of field.lines) lines.push(`    ${line}`)
  }
  for (const connection of connections.slice(0, MAX_CONNECTIONS_LISTED)) {
    lines.push(`    - ${connection.label}`)
  }
  if (connections.length > MAX_CONNECTIONS_LISTED) {
    lines.push(`    - …and ${connections.length - MAX_CONNECTIONS_LISTED} more`)
  }
  return lines
}
