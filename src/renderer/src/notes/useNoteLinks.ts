import { useCallback, useMemo, useState } from 'react'
import type { Edge, Node, ReactFlowInstance } from '@xyflow/react'
import type { VisibilitySet } from '@shared/diagram'
import type { NoteShadow } from '@shared/document/documentSave'
import { noteLinkMarkdown, type NoteLink } from '@shared/notes/noteLinks'
import { boxAround, panIntoView } from '../canvas/panIntoView'
import { useEventCallback } from '../canvas/useEventCallback'
import { showAlert } from '../ui/alerts'
import type { ContextMenuItem } from '../ui/ContextMenu'
import { canHaveNote, GONE, isDeadLink, linkTarget, type LinkWorld } from './linkTarget'
import type { NoteLinkActions } from './noteLinkContext'

export interface NoteLinks {
  actions: NoteLinkActions
  // CSS that outlines what the hovered link points to; empty when nothing is hovered.
  highlightCss: string
  // "Copy link" for an element's or a connection's context menu, and for a visibility set.
  noteLinkItems: (id: string) => ContextMenuItem[]
  copySetLink: (setId: string) => void
}

const quote = (id: string): string => id.replace(/["\\]/g, '\\$&')

function highlightRules(nodeIds: string[], edgeIds: string[]): string {
  const rules: string[] = []
  if (nodeIds.length > 0) {
    const nodes = nodeIds.map((id) => `.react-flow__node[data-id="${quote(id)}"]`).join(',')
    rules.push(
      `${nodes}{outline:3px solid var(--search-match-color);outline-offset:4px;border-radius:6px}`
    )
  }
  if (edgeIds.length > 0) {
    const edges = edgeIds.map((id) => `.react-flow__edge[data-id="${quote(id)}"]`).join(',')
    const glow = 'drop-shadow(0 0 3px var(--search-match-color))'
    rules.push(`${edges}{filter:${glow} ${glow}}`)
  }
  return rules.join('')
}

// Following the links in notes (docs/file-format.md): hovering outlines the target, clicking brings
// it into view and, for `/note`, opens its note. Neither selects anything or shows a hidden set.
export function useNoteLinks({
  nodes,
  edges,
  sets,
  hiddenSetIds,
  noteShadows,
  openLinked,
  rfInstance
}: {
  nodes: Node[]
  edges: Edge[]
  sets: VisibilitySet[]
  hiddenSetIds: ReadonlySet<string>
  noteShadows: Record<string, NoteShadow>
  openLinked: (nodeId: string) => void
  rfInstance: ReactFlowInstance
}): NoteLinks {
  const [hovered, setHovered] = useState<NoteLink | null>(null)

  const hasNote = useCallback(
    (node: Node): boolean =>
      typeof node.data?.notes === 'string' || !!noteShadows[node.id]?.content.trim(),
    [noteShadows]
  )
  const world = useMemo<LinkWorld>(
    () => ({ nodes, edges, sets, hiddenSetIds, hasNote }),
    [nodes, edges, sets, hiddenSetIds, hasNote]
  )

  const follow = useEventCallback((link: NoteLink) => {
    const target = linkTarget(link, world)
    if (!target) {
      showAlert(GONE)
      return
    }
    const box = boxAround(target.nodeIds, target.edgeIds, nodes, edges)
    if (box) panIntoView(rfInstance, box, { zoomOutToFit: target.kind !== 'node' })
    if (target.noteOf) openLinked(target.noteOf)
    if (target.warning) showAlert(target.warning)
  })

  const isDead = useCallback((link: NoteLink) => isDeadLink(link, world), [world])
  const actions = useMemo<NoteLinkActions>(
    () => ({ isDead, follow, hover: setHovered }),
    [isDead, follow]
  )

  const target = hovered ? linkTarget(hovered, world) : null
  const highlightCss = target ? highlightRules(target.nodeIds, target.edgeIds) : ''

  const copy = (text: string, id: string, note: boolean): void => {
    void window.api.copyToClipboard(noteLinkMarkdown(text, id, note))
  }

  // Both read the graph when used, so their identity does not change with it: noteLinkItems goes into
  // the context every element reads.
  const noteLinkItems = useEventCallback((id: string): ContextMenuItem[] => {
    const node = rfInstance.getNode(id)
    const edge = node ? undefined : rfInstance.getEdge(id)
    if (!node && !edge) return []
    const label = typeof node?.data?.label === 'string' ? node.data.label : ''
    const edgeLabel = typeof edge?.data?.label === 'string' ? edge.data.label : ''
    const name = (nodeId: string): string =>
      String(rfInstance.getNode(nodeId)?.data?.label ?? '')
        .split('\n')[0]
        .trim()
    const text = node
      ? label.trim() || String(node.data?.kind ?? node.type ?? 'element')
      : edgeLabel.trim() || `${name(edge!.source)} to ${name(edge!.target)}`
    // A submenu only where there is a choice: without a note there is one thing to copy.
    return node && canHaveNote(node)
      ? [
          {
            label: 'Copy link',
            submenu: [
              { label: 'To the element', onSelect: () => copy(text, id, false) },
              { label: 'To its note', onSelect: () => copy(text, id, true) }
            ]
          }
        ]
      : [{ label: 'Copy link', onSelect: () => copy(text, id, false) }]
  })

  const copySetLink = useEventCallback((setId: string) => {
    const set = sets.find((s) => s.id === setId)
    if (set) copy(set.name, set.id, false)
  })

  return { actions, highlightCss, noteLinkItems, copySetLink }
}
