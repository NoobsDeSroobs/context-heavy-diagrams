import type { DiagramSecurity } from '../threat-matrix/schema.ts'
import type { DiagramNode } from '../nodes/schema.ts'
import type { DiagramFile } from './file.ts'
import { LEGACY_KIND_IDS } from '../stencils/kinds.ts'
import { withoutUncarriedFields } from '../nodes/carriedFields.ts'

// Legacy field/value names from before the Shape -> Entity rename — accepted on
// load so a file saved before the rename keeps opening
// unmodified, never written. serializeDiagram always emits the current
// names, so a loaded-then-saved file silently upgrades itself. Remove once
// no file predating the rename is expected to still be opened. Three spots
// carried 'shape': a node's own `type`, a legend entry's `kind`, and
// DiagramSecurity's matrix-membership id lists.
export function normalizeLegacyFields(diagram: DiagramFile): DiagramFile {
  // A node's note path was stored as `data.details` until it was renamed to `notes`. When
  // both are present `notes` wins.
  const hasLegacyNotesKey = diagram.nodes.some((n) => 'details' in n.data)
  const withNotes = hasLegacyNotesKey
    ? diagram.nodes.map((n) => {
        if (!('details' in n.data)) return n
        const { details, ...data } = n.data as DiagramNode['data'] & { details?: string }
        return { ...n, data: { ...data, notes: data.notes ?? details } }
      })
    : diagram.nodes

  // A kind renamed since the file was written is read as its current id and written as that.
  const withKinds = withNotes.some(
    (n) => n.data.kind !== undefined && Object.hasOwn(LEGACY_KIND_IDS, n.data.kind)
  )
    ? withNotes.map((n) =>
        n.data.kind !== undefined && Object.hasOwn(LEGACY_KIND_IDS, n.data.kind)
          ? { ...n, data: { ...n.data, kind: LEGACY_KIND_IDS[n.data.kind] } }
          : n
      )
    : withNotes

  const hasLegacyNodeType = withKinds.some((n) => (n.type as string | undefined) === 'shape')
  const nodes = hasLegacyNodeType
    ? withKinds.map((n) =>
        (n.type as string | undefined) === 'shape' ? { ...n, type: 'entity' } : n
      )
    : withKinds

  const hasLegacyLegendKind = diagram.legend?.some((entry) => (entry.kind as string) === 'shape')
  const legend = hasLegacyLegendKind
    ? diagram.legend!.map((entry) =>
        (entry.kind as string) === 'shape' ? { ...entry, kind: 'entity' as const } : entry
      )
    : diagram.legend

  const legacySecurity = diagram.security as
    (DiagramSecurity & { matrixShapeIds?: string[]; hiddenShapeIds?: string[] }) | undefined
  const hasLegacySecurityIds = !!(legacySecurity?.matrixShapeIds || legacySecurity?.hiddenShapeIds)
  const security = hasLegacySecurityIds
    ? (() => {
        // Destructure the legacy keys out rather than spreading them
        // through — `rest` carries only current-shape fields, so the
        // normalized object never leaks the old names back into memory.
        const { matrixShapeIds, hiddenShapeIds, ...rest } = legacySecurity!
        return {
          ...rest,
          matrixEntityIds: legacySecurity!.matrixEntityIds ?? matrixShapeIds ?? [],
          hiddenEntityIds: legacySecurity!.hiddenEntityIds ?? hiddenShapeIds
        }
      })()
    : diagram.security

  if (
    withKinds === withNotes &&
    !hasLegacyNotesKey &&
    !hasLegacyNodeType &&
    !hasLegacyLegendKind &&
    !hasLegacySecurityIds
  ) {
    return diagram
  }
  return {
    ...diagram,
    nodes,
    ...(legend !== undefined ? { legend } : {}),
    ...(security ? { security } : {})
  }
}

// What reading this text drops from its text elements, in words for the person who opened it, or
// nothing. `raw` is text parseDiagram has accepted.
export function textReferences(raw: string): string[] {
  const { nodes } = normalizeLegacyFields(JSON.parse(raw) as DiagramFile)
  const held = nodes.filter((n) => n.type === 'text' && (n.data.notes || n.data.linkedDiagram))
  return held.map((n) => {
    const first = String(n.data.label).split('\n')[0]
    const label = first.length > 40 ? `${first.slice(0, 40)}…` : first
    const what = [n.data.notes && 'a note', n.data.linkedDiagram && 'a link']
    return `"${label}" (${what.filter(Boolean).join(' and ')})`
  })
}

// What opening a file tells the person about them.
export function droppedFromText(raw: string): string | undefined {
  const names = textReferences(raw)
  if (names.length === 0) return undefined
  return `Text elements have no note and no link to another diagram, so these were left out: ${names.join(', ')}. Note files stay on disk. The diagram file keeps the references until it is next changed and saved.`
}

// Deliberately no metadata/requiredTags-specific validation here (see
// ADR 0022) — parseDiagram has never validated the shape of any other optional
// field either (icons, style, connectionPoints, ...), so singling out
// metadata for stricter treatment would be inconsistent rather than more
// correct. A malformed metadata value just flows through as-is; Canvas's
// own sync pass (syncElementMetadata) is what actually reconciles required
// tags against reality, on every file open.
export function parseDiagram(raw: string): DiagramFile {
  const parsed: unknown = JSON.parse(raw)
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    (parsed as { version?: unknown }).version !== 1 ||
    !Array.isArray((parsed as { nodes?: unknown }).nodes) ||
    !Array.isArray((parsed as { edges?: unknown }).edges)
  ) {
    throw new Error('Not a recognized diagram.json (expected { version: 1, nodes, edges, ... })')
  }
  const diagram = normalizeLegacyFields(parsed as DiagramFile)
  // What an element's type does not carry (see carriedFields.ts) is dropped here, so no reader sees
  // what an earlier version wrote.
  const nodes = diagram.nodes.map(withoutUncarriedFields)
  return nodes.some((n, i) => n !== diagram.nodes[i]) ? { ...diagram, nodes } : diagram
}
