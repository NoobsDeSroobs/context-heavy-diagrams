import { describe, expect, it } from 'vitest'
import { serializeDiagram, type DiagramFile } from '@shared/diagram'
import type { DiagramEdge } from '@shared/edges/schema'
import type { DiagramNode } from '@shared/nodes/schema'
import type { DiagramSecurity } from '@shared/threat-matrix/schema'
import { fromDiagramFile, toDiagramFile } from '../document/diagramConversion'
import { createDiagramStore, emptyDiagramState, type DiagramState } from './diagramStore'

// What undo covers, property by property of the file format. A property added to the format fails
// the type check until it is listed here.
type Property =
  | Exclude<keyof DiagramFile, 'nodes' | 'edges' | 'security'>
  | `node.${Exclude<keyof DiagramNode, 'data'>}`
  | `node.data.${keyof DiagramNode['data']}`
  | `edge.${keyof DiagramEdge}`
  | `security.${keyof DiagramSecurity}`

type Change = (file: DiagramFile) => DiagramFile
type Entry =
  | { undone: Change }
  // Kept in the file, but a way of looking at the diagram: changing it takes no step.
  | { view: Change }
  // Not something a person changes: the application's own, or what an element is known by.
  | { own: string }

const base: DiagramFile = {
  version: 1,
  visibilitySets: [{ id: 'v', name: 'Today' }],
  edgeDirectionSets: [
    { id: 'd1', name: 'Data' },
    { id: 'd2', name: 'Trigger' }
  ],
  security: { threats: [{ id: 't', name: 'Theft' }], matrixEntityIds: ['a'] },
  nodes: [
    { id: 'c', type: 'container', position: { x: 0, y: 200 }, data: { label: 'Platform' } },
    {
      id: 'a',
      type: 'entity',
      position: { x: 0, y: 0 },
      size: { width: 120, height: 60 },
      zIndex: 40,
      data: { label: 'Billing' }
    },
    {
      id: 's',
      type: 'stencil',
      position: { x: 300, y: 0 },
      zIndex: 40,
      data: { label: 'Done', kind: 'event-end' }
    },
    {
      id: 'l',
      type: 'line',
      position: { x: 0, y: 400 },
      size: { width: 100, height: 10 },
      data: {
        label: '',
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 10 }
        ]
      }
    }
  ],
  edges: [
    {
      id: 'e',
      type: 'labeled',
      source: 'a',
      target: 's',
      directionSets: { d1: { source: 'a', target: 's' }, d2: { source: 'a', target: 's' } }
    }
  ]
}

const top =
  (patch: Partial<DiagramFile>): Change =>
  (file) => ({ ...file, ...patch })
const node =
  (id: string, patch: Partial<DiagramNode>): Change =>
  (file) => ({ ...file, nodes: file.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) })
const data =
  (id: string, patch: Partial<DiagramNode['data']>): Change =>
  (file) => ({
    ...file,
    nodes: file.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n))
  })
const edge =
  (patch: Partial<DiagramEdge>): Change =>
  (file) => ({ ...file, edges: file.edges.map((e) => ({ ...e, ...patch })) })
const security =
  (patch: Partial<DiagramSecurity>): Change =>
  (file) => ({ ...file, security: { ...file.security!, ...patch } })

const scale = [{ value: 1, label: 'Rare', description: 'Once in a lifetime' }]

const properties: Record<Property, Entry> = {
  version: { own: 'the format version' },
  savedWith: { own: 'the version of the application that saved last' },
  iconPacks: { own: 'written at each save from the icons in the diagram' },

  metadata: { undone: top({ metadata: { owner: 'Sam' } }) },
  requiredTags: { undone: top({ requiredTags: [{ key: 'owner', lock: 'lockedEditable' }] }) },
  highlights: { undone: top({ highlights: [{ key: 'owner', value: 'Sam', color: '#ff0000' }] }) },
  legend: { undone: top({ legend: [{ id: 'g', kind: 'entity', label: 'Service' }] }) },
  gravityPresets: { undone: top({ gravityPresets: [{ id: 'g', label: 'Soft', value: 0.2 }] }) },
  maxConnectionPointsPerSide: { undone: top({ maxConnectionPointsPerSide: 5 }) },
  fontFamily: { undone: top({ fontFamily: 'serif' }) },
  edgeLabelBackground: { undone: top({ edgeLabelBackground: { horizontal: 'shrinkwrap' } }) },
  edgeDirectionSets: {
    undone: top({
      edgeDirectionSets: [
        { id: 'd1', name: 'Data flow' },
        { id: 'd2', name: 'Trigger' }
      ]
    })
  },
  activeEdgeDirectionSetId: { view: top({ activeEdgeDirectionSetId: 'd2' }) },
  visibilitySets: { undone: top({ visibilitySets: [{ id: 'v', name: 'Later' }] }) },
  stories: { undone: top({ stories: [{ id: 'y', name: 'Tour', steps: [] }] }) },

  'security.threats': { undone: security({ threats: [{ id: 't', name: 'Fire' }] }) },
  'security.matrixEntityIds': { undone: security({ matrixEntityIds: [] }) },
  'security.probabilityScale': { undone: security({ probabilityScale: scale }) },
  'security.consequenceScale': { undone: security({ consequenceScale: scale }) },
  'security.hiddenThreatIds': { view: security({ hiddenThreatIds: ['t'] }) },
  'security.hiddenEntityIds': { view: security({ hiddenEntityIds: ['a'] }) },

  'node.id': { own: 'what the element is known by' },
  'node.type': { undone: node('c', { type: 'text' }) },
  'node.position': { undone: node('a', { position: { x: 10, y: 0 } }) },
  'node.size': { undone: node('a', { size: { width: 200, height: 60 } }) },
  'node.rotation': { undone: node('a', { rotation: 45 }) },
  'node.zIndex': { undone: node('a', { zIndex: 41 }) },
  'node.connectionPoints': {
    undone: node('a', { connectionPoints: [{ id: 'p', side: 'top', offset: 0.3 }] })
  },
  'node.parentId': { undone: node('a', { parentId: 'c' }) },
  'node.locked': { undone: node('a', { locked: true }) },
  'node.visibilitySetIds': { undone: node('a', { visibilitySetIds: ['v'] }) },
  'node.style': { undone: node('a', { style: { fill: '#ff0000' } }) },
  'node.metadata': { undone: node('a', { metadata: { owner: { value: 'Sam' } } }) },

  'node.data.label': { undone: data('a', { label: 'Invoicing' }) },
  'node.data.icons': { undone: data('a', { icons: { topLeft: { source: 'builtin', id: 'x' } } }) },
  'node.data.notes': { undone: data('a', { notes: 'notes/Billing.md' }) },
  'node.data.linkedDiagram': { undone: data('a', { linkedDiagram: 'billing.chd' }) },
  'node.data.kind': { undone: data('s', { kind: 'decision' }) },
  'node.data.outcome': { undone: data('s', { outcome: 'failed' }) },
  'node.data.reach': { undone: data('s', { reach: 'flow' }) },
  'node.data.flowPosition': { undone: data('s', { flowPosition: 'start' }) },
  'node.data.labelPosition': { undone: data('s', { labelPosition: 'above' }) },
  'node.data.labelOffset': { undone: data('s', { labelOffset: { x: 5, y: 40 } }) },
  'node.data.points': {
    undone: data('l', {
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 10, gravity: 0 }
      ]
    })
  },
  'node.data.references': { undone: data('a', { references: ['assets/references/a.png'] }) },
  'node.data.security': {
    undone: data('a', { security: { t: { probability: 2, consequence: 3 } } })
  },

  'edge.id': { own: 'what the connection is known by' },
  'edge.type': { undone: edge({ type: 'other' }) },
  'edge.source': { undone: edge({ source: 'c' }) },
  'edge.target': { undone: edge({ target: 'c' }) },
  'edge.sourceHandle': { undone: edge({ sourceHandle: 'top' }) },
  'edge.targetHandle': { undone: edge({ targetHandle: 'top' }) },
  'edge.label': { undone: edge({ label: 'calls' }) },
  'edge.style': { undone: edge({ style: { stroke: '#ff0000' } }) },
  'edge.metadata': { undone: edge({ metadata: { owner: { value: 'Sam' } } }) },
  'edge.directionSets': {
    undone: edge({
      directionSets: { d1: { source: 'a', target: 's' }, d2: { source: 's', target: 'a' } }
    })
  },
  'edge.visibilitySetIds': { undone: edge({ visibilitySetIds: ['v'] }) },
  'edge.points': { undone: edge({ points: [{ x: 100, y: 100 }] }) }
}

const fields = Object.keys(emptyDiagramState()) as (keyof DiagramState)[]

const written = (s: DiagramState): string =>
  serializeDiagram(
    toDiagramFile(
      s.nodes,
      s.edges,
      s.metadata,
      s.requiredTags,
      s.highlights,
      s.legend,
      s.gravityPresets,
      s.maxConnectionPointsPerSide,
      s.edgeDirectionSets,
      s.activeEdgeDirectionSetId,
      s.security,
      s.fontFamily,
      s.visibilitySets,
      s.stories,
      s.edgeLabelBackground
    )
  )

// The diagram as it was, then changed to `after` in one action, as any part of the app would.
async function changed(change: Change): Promise<{
  store: ReturnType<typeof createDiagramStore>
  was: string
  is: string
}> {
  const before: DiagramState = fromDiagramFile(base)
  const after: DiagramState = fromDiagramFile(change(base))
  const store = createDiagramStore()
  const put = <K extends keyof DiagramState>(key: K, from: DiagramState): void =>
    store.set(key, from[key])
  store.quietly(() => fields.forEach((key) => put(key, before)))
  fields.forEach((key) => put(key, after))
  await Promise.resolve()
  expect(written(after), 'the property reaches the file').not.toBe(written(before))
  return { store, was: written(before), is: written(after) }
}

describe('what undo covers, by property of the file', () => {
  for (const [name, entry] of Object.entries(properties)) {
    if ('undone' in entry) {
      it(`undoes and redoes ${name}`, async () => {
        const { store, was, is } = await changed(entry.undone)
        store.undo()
        expect(written(store.get())).toBe(was)
        store.redo()
        expect(written(store.get())).toBe(is)
      })
    } else if ('view' in entry) {
      it(`takes no step for ${name}`, async () => {
        const { store } = await changed(entry.view)
        expect(store.history().canUndo).toBe(false)
      })
    }
  }
})
