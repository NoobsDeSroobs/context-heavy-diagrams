import type {
  DiagramFile,
  JsonValue,
  MetadataEntry,
  RequiredTagDefinition
} from '../diagram/index.ts'
import { nodeCarriesTags, syncElementMetadata } from './metadataSync.ts'

// Moving required tags between a diagram and the diagrams its nodes link to, one level at a time
// (docs/planning/epics/0230). Push is authoritative, pull aggregative; neither touches an element's
// value except to reset one a push has made invalid. Pure: the main process reads and writes the files.

const named = (tags: RequiredTagDefinition[]): RequiredTagDefinition[] => tags.filter((t) => t.key)

const copyDefinition = (def: RequiredTagDefinition): RequiredTagDefinition => ({
  ...def,
  ...(def.allowedValues ? { allowedValues: [...def.allowedValues] } : {})
})

const sameDefinition = (a: RequiredTagDefinition, b: RequiredTagDefinition): boolean =>
  a.key === b.key &&
  a.lock === b.lock &&
  (a.defaultValue ?? null) === (b.defaultValue ?? null) &&
  JSON.stringify(a.allowedValues ?? null) === JSON.stringify(b.allowedValues ?? null)

// --- push

export interface LinkedNode {
  linkedDiagram: string
  metadata?: Record<string, MetadataEntry>
}

export interface PushRequest {
  // The link as the node stores it (relative to the parent diagram).
  path: string
  tags: RequiredTagDefinition[]
}

// What goes to each linked diagram: the parent's required tags the linking node has a value for. A
// node holding None for a tag means the tag does not apply below it, so that sub-diagram never gets
// it; a diagram linked from several nodes gets the tags any of them has a value for. A diagram
// nothing applies to is still listed, with no tags, so the preview can say so.
export function pushRequests(
  requiredTags: RequiredTagDefinition[],
  links: LinkedNode[]
): PushRequest[] {
  const byPath = new Map<string, Set<string>>()
  for (const link of links) {
    const keys = byPath.get(link.linkedDiagram) ?? new Set<string>()
    for (const def of named(requiredTags)) {
      const value: JsonValue = link.metadata?.[def.key]?.value ?? null
      if (value !== null) keys.add(def.key)
    }
    byPath.set(link.linkedDiagram, keys)
  }
  return [...byPath].map(([path, keys]) => ({
    path,
    tags: named(requiredTags)
      .filter((def) => keys.has(def.key))
      .map(copyDefinition)
  }))
}

export interface PushChange {
  created: string[]
  updated: string[]
  // Element values reset to the default because the pushed tag no longer allows them.
  reset: number
  // Free tags that held a pushed key, moved aside as `key (demoted)`.
  moved: number
  changed: boolean
}

// The child with the pushed definitions in place of its own (or added), every other required tag of
// its own kept, and every entity, container and edge reconciled with the shared rules, so a value
// that is still allowed stays and any other resets, now and not when the file is next opened.
export function pushToDiagram(
  diagram: DiagramFile,
  tags: RequiredTagDefinition[]
): { diagram: DiagramFile; change: PushChange } {
  const template = [...(diagram.requiredTags ?? [])]
  const created: string[] = []
  const updated: string[] = []
  for (const def of named(tags)) {
    const at = template.findIndex((own) => own.key === def.key)
    if (at < 0) {
      template.push(copyDefinition(def))
      created.push(def.key)
    } else if (!sameDefinition(template[at], def)) {
      template[at] = copyDefinition(def)
      updated.push(def.key)
    }
  }

  const notices: string[] = []
  const nodes = diagram.nodes.map((node) => {
    if (!nodeCarriesTags(node.type)) return node
    const label = `${node.type === 'container' ? 'Container' : 'Entity'} "${node.data.label || node.id}"`
    return withMetadata(node, syncElementMetadata(node.metadata, template, label, notices))
  })
  const edges = diagram.edges.map((edge) =>
    withMetadata(
      edge,
      syncElementMetadata(edge.metadata, template, `Edge "${edge.label || edge.id}"`, notices)
    )
  )

  const next: DiagramFile = {
    ...diagram,
    ...(template.length > 0 ? { requiredTags: template } : {}),
    nodes,
    edges
  }
  const changed = JSON.stringify(next) !== JSON.stringify(diagram)
  return {
    diagram: changed ? next : diagram,
    change: {
      created,
      updated,
      reset: notices.filter((n) => n.includes('reset to default value')).length,
      moved: notices.filter((n) => n.includes('previous free value moved')).length,
      changed
    }
  }
}

function withMetadata<T extends { metadata?: Record<string, MetadataEntry> }>(
  element: T,
  metadata: Record<string, MetadataEntry> | undefined
): T {
  const next = { ...element }
  if (metadata) next.metadata = metadata
  else delete next.metadata
  return next
}

// What the main process reports for a push, planned or done. Paths are shown relative to the
// parent diagram's folder. `external` links lie outside that folder and are never touched.
export interface PushResult {
  children: {
    path: string
    tags: string[]
    change: PushChange
    // Of a diagram the push changes: it is open in a window, or a newer version saved it.
    open?: boolean
    newer?: boolean
    // Text elements of it whose note or link the write takes away.
    textReferences?: string[]
    // Why it could not be written; the others are written all the same.
    failed?: string
  }[]
  external: string[]
  unreadable: string[]
}

// --- pull

// What the main process reads for a pull: the required tags of each linked diagram it could read.
export interface PullSource {
  children: { path: string; requiredTags: RequiredTagDefinition[] }[]
  external: string[]
  unreadable: string[]
}

export interface PullChange {
  added: string[]
  // Existing tags whose allowed values grew, with the values added.
  extended: { key: string; values: string[] }[]
}

// The parent's required tags widened to cover the linked diagrams': a tag it lacks is created (lock
// from the first diagram that has it, default None), and an existing tag's allowed values grow to the
// union. Never removes or narrows, and leaves the parent's own default and lock alone. A diagram with
// no list of allowed values adds no values.
export function pullFromChildren(
  parentTags: RequiredTagDefinition[],
  children: RequiredTagDefinition[][]
): { tags: RequiredTagDefinition[]; change: PullChange } {
  const tags = parentTags.map(copyDefinition)
  const added: string[] = []
  const grown = new Map<string, string[]>()

  for (const child of children) {
    for (const def of named(child)) {
      const own = tags.find((t) => t.key === def.key)
      if (!own) {
        const fresh: RequiredTagDefinition = {
          key: def.key,
          lock: def.lock,
          ...(def.allowedValues ? { allowedValues: [...def.allowedValues] } : {})
        }
        tags.push(fresh)
        added.push(def.key)
        continue
      }
      if (!def.allowedValues) continue
      // A tag made by this pull from a diagram with no list takes a later diagram's list, so the
      // result does not depend on the order of the links.
      if (!own.allowedValues && !added.includes(own.key)) continue
      const have = own.allowedValues ?? []
      const missing = def.allowedValues.filter((v) => !have.includes(v))
      if (missing.length === 0) continue
      own.allowedValues = [...have, ...missing]
      if (!added.includes(own.key)) grown.set(own.key, [...(grown.get(own.key) ?? []), ...missing])
    }
  }
  return {
    tags,
    change: {
      added,
      extended: [...grown].map(([key, values]) => ({ key, values }))
    }
  }
}
