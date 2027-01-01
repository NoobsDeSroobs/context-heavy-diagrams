import { useState } from 'react'
import type { Node } from '@xyflow/react'
import type { MetadataEntry, RequiredTagDefinition } from '@shared/diagram'
import { pullFromChildren, pushRequests, type LinkedNode } from '@shared/tagging/cascade'
import { changedByPush, NO_UNDO, pullLines, pushLines } from './cascadeText'

// What the Required Tags panel shows under its Push and Pull buttons: a preview with the button that
// carries it out, then what was done. Inline rather than a native dialog: a confirm() followed by the
// panel's drop-downs left them unresponsive (docs/known-issues.md).
export interface TagCascadePanel {
  title: string
  lines: string[]
  confirm?: { label: string; run: () => Promise<void> }
}

export interface TagCascade {
  panel: TagCascadePanel | null
  startPush: () => void
  startPull: () => void
  confirm: () => void
  dismiss: () => void
}

interface Params {
  currentPath: string | null
  nodes: Node[]
  requiredTags: RequiredTagDefinition[]
  // The same path a hand edit of the template takes, so a pull re-syncs every element and is undoable
  // and saved like one.
  onChangeRequiredTags: (tags: RequiredTagDefinition[]) => void
}

function linkedNodes(nodes: Node[]): LinkedNode[] {
  const links: LinkedNode[] = []
  for (const node of nodes) {
    const linked = node.data?.linkedDiagram
    if (typeof linked !== 'string') continue
    links.push({
      linkedDiagram: linked,
      metadata: node.data?.metadata as Record<string, MetadataEntry> | undefined
    })
  }
  return links
}

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

export function useTagCascade({
  currentPath,
  nodes,
  requiredTags,
  onChangeRequiredTags
}: Params): TagCascade {
  const [panel, setPanel] = useState<TagCascadePanel | null>(null)

  // The links are read from the live nodes (they may hold unsaved link edits); a diagram that was
  // never saved has no folder to resolve them in.
  const prepare = (title: string): { path: string; links: LinkedNode[] } | null => {
    if (!currentPath) {
      setPanel({
        title,
        lines: ['Save the diagram first, so its links have a folder to resolve in.']
      })
      return null
    }
    const links = linkedNodes(nodes)
    if (links.length === 0) {
      setPanel({ title, lines: ['No node of this diagram links to another diagram.'] })
      return null
    }
    return { path: currentPath, links }
  }

  const startPush = (): void => {
    const title = 'Push down'
    const ready = prepare(title)
    if (!ready) return
    const requests = pushRequests(requiredTags, ready.links)
    if (requests.every((request) => request.tags.length === 0)) {
      setPanel({
        title,
        lines: [
          'Nothing to push: every node that links to another diagram holds None for every required tag.',
          'A tag is pushed to the diagram a node links to only when that node has a value for it. Give the node a value, then push again.'
        ]
      })
      return
    }
    window.api
      .previewPushRequiredTags(ready.path, requests)
      .then((preview) => {
        const changed = changedByPush(preview)
        setPanel({
          title,
          lines: changed > 0 ? [...pushLines(preview), NO_UNDO] : pushLines(preview),
          confirm:
            changed > 0
              ? {
                  label: `Push to ${changed} ${changed === 1 ? 'diagram' : 'diagrams'}`,
                  run: async () => {
                    const done = await window.api.pushRequiredTags(ready.path, requests)
                    const title = done.children.some((child) => child.failed)
                      ? 'Pushed, but not to all'
                      : 'Pushed'
                    setPanel({ title, lines: pushLines(done) })
                  }
                }
              : undefined
        })
      })
      .catch((error: unknown) =>
        setPanel({ title, lines: [`Could not scan the linked diagrams: ${messageOf(error)}`] })
      )
  }

  const startPull = (): void => {
    const title = 'Pull up'
    const ready = prepare(title)
    if (!ready) return
    window.api
      .readLinkedRequiredTags(
        ready.path,
        ready.links.map((link) => link.linkedDiagram)
      )
      .then((source) => {
        const pulled = pullFromChildren(
          requiredTags,
          source.children.map((child) => child.requiredTags)
        )
        const lines = pullLines(pulled.change, source)
        const changes = pulled.change.added.length + pulled.change.extended.length
        setPanel({
          title,
          lines,
          confirm:
            changes > 0
              ? {
                  label: 'Pull',
                  run: async () => {
                    onChangeRequiredTags(pulled.tags)
                    setPanel({ title: 'Pulled', lines })
                  }
                }
              : undefined
        })
      })
      .catch((error: unknown) =>
        setPanel({ title, lines: [`Could not read the linked diagrams: ${messageOf(error)}`] })
      )
  }

  const confirm = (): void => {
    const run = panel?.confirm?.run
    if (!run) return
    run().catch((error: unknown) =>
      setPanel({ title: 'Failed', lines: [`The change was not made: ${messageOf(error)}`] })
    )
  }

  return { panel, startPush, startPull, confirm, dismiss: () => setPanel(null) }
}
