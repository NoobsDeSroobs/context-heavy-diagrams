// What an assistant can ask about a diagram while it builds one: the elements as they stand (with
// absolute positions and the connection points an edge may name) and how much room an edge label
// needs. All read-only and all taking a diagram, not a file. What is wrong with the layout is
// layout/layoutIssues.ts, which the app's Diagnostics reads too.
import type {
  DiagramFile,
  HighlightDefinition,
  JsonValue,
  LegendEntry,
  MetadataEntry,
  RequiredTagDefinition
} from '../diagram/index.ts'
import { labelChipSize, labelNeededGap, labelTargetGap } from '../layout/labelClearance.ts'
import { crossingText, edgeCrossing } from '../crossings/crossings.ts'
import { describeStep, describeStepNamed } from '../visibility/story.ts'
import { summarizeEdge, summarizeNode, type EdgeSummary, type NodeSummary } from './operations.ts'

export interface DescribedNode extends NodeSummary {
  tags?: Record<string, JsonValue>
  // The names of the visibility sets it is in (ADR 0194).
  visibilitySets?: string[]
  // The relative paths stored on the element: the diagram it links to, the Markdown file of its note.
  link?: string
  note?: string
  // Only when asked for: the style fields the element sets.
  style?: Record<string, unknown>
}

export interface DescribedEdge extends EdgeSummary {
  tags?: Record<string, JsonValue>
  visibilitySets?: string[]
  // Only for an edge that crosses the border of a container: the route by container name ("Sales →
  // Finance", "outside" for none), information and not an issue.
  crossing?: string
  style?: Record<string, unknown>
}

export interface DiagramDescription {
  nodes: DescribedNode[]
  edges: DescribedEdge[]
  // The diagram-level pieces, each present only when the diagram has any.
  diagramTags?: Record<string, JsonValue>
  requiredTags?: RequiredTagDefinition[]
  highlights?: HighlightDefinition[]
  legend?: LegendEntry[]
  // The visibility sets of the diagram and how many elements are in each (ADR 0194).
  visibilitySets?: { id: string; name: string; elements: number }[]
  // Each story with its steps in words, by the names of the sets (ADR 0194).
  stories?: { name: string; start?: string; steps: string[] }[]
}

function tagsOf(
  metadata: Record<string, MetadataEntry> | undefined
): { tags: Record<string, JsonValue> } | Record<string, never> {
  const keys = Object.keys(metadata ?? {})
  if (!metadata || keys.length === 0) return {}
  return { tags: Object.fromEntries(keys.map((key) => [key, metadata[key].value])) }
}

// `styles` adds the style fields each element and edge sets (colours, line style, markers, label
// position): a long answer otherwise, so it is asked for.
export function describeDiagram(
  diagram: DiagramFile,
  { styles = false }: { styles?: boolean } = {}
): DiagramDescription {
  const styleOf = (style: object | undefined): { style?: Record<string, unknown> } =>
    styles && style && Object.keys(style).length > 0 ? { style: { ...style } } : {}
  const setNameById = new Map((diagram.visibilitySets ?? []).map((s) => [s.id, s.name]))
  // Only the sets the diagram holds are named; an id with no set is left out here (it hides nothing).
  const setNamesOf = (ids: string[] | undefined): { visibilitySets?: string[] } => {
    const names = (ids ?? []).flatMap((id) => setNameById.get(id) ?? [])
    return names.length > 0 ? { visibilitySets: names } : {}
  }
  const byId = new Map(diagram.nodes.map((n) => [n.id, n]))
  const parentOf = (id: string): string | undefined => byId.get(id)?.parentId
  const nameOf = (id: string): string => byId.get(id)?.data.label || id
  const crossingOf = (e: DiagramFile['edges'][number]): { crossing?: string } => {
    const crossing = edgeCrossing(e.source, e.target, parentOf)
    return crossing ? { crossing: crossingText(crossing, nameOf) } : {}
  }
  return {
    nodes: diagram.nodes.map((n) => ({
      ...summarizeNode(diagram, n),
      ...setNamesOf(n.visibilitySetIds),
      ...tagsOf(n.metadata),
      ...(n.data.linkedDiagram ? { link: n.data.linkedDiagram } : {}),
      ...(n.data.notes ? { note: n.data.notes } : {}),
      ...styleOf(n.style)
    })),
    edges: diagram.edges.map((e) => ({
      ...summarizeEdge(e),
      ...crossingOf(e),
      ...setNamesOf(e.visibilitySetIds),
      ...tagsOf(e.metadata),
      ...styleOf(e.style)
    })),
    ...(diagram.metadata && Object.keys(diagram.metadata).length > 0
      ? { diagramTags: diagram.metadata }
      : {}),
    ...(diagram.requiredTags?.length ? { requiredTags: diagram.requiredTags } : {}),
    ...(diagram.highlights?.length ? { highlights: diagram.highlights } : {}),
    ...(diagram.legend?.length ? { legend: diagram.legend } : {}),
    ...(diagram.visibilitySets?.length
      ? {
          // The id is what a link in a note names (docs/file-format.md, "Links in notes").
          visibilitySets: diagram.visibilitySets.map((set) => ({
            id: set.id,
            name: set.name,
            elements: [...diagram.nodes, ...diagram.edges].filter((el) =>
              el.visibilitySetIds?.includes(set.id)
            ).length
          }))
        }
      : {}),
    ...(diagram.stories?.length
      ? {
          stories: diagram.stories.map((story) => ({
            name: story.name,
            ...(story.start?.actions?.length
              ? { start: describeStep(story.start, setNameById) }
              : {}),
            steps: story.steps.map((step) => describeStepNamed(step, setNameById))
          }))
        }
      : {})
  }
}

export interface RoomQuestion {
  label: string
  // 'horizontal': the two elements sit side by side; 'vertical': one above the other.
  direction: 'horizontal' | 'vertical'
  fontSize?: number
  bold?: boolean
  fontFamily?: string
  startMarker?: string
  endMarker?: string
  // How far along the edge from its source the label sits (0 to 1); absent means the middle.
  position?: number
}

export interface Room {
  // The clear space between the two elements, in px, below which the label hides the line or its end.
  minimum: number
  // Enough for the line to read as solid, dashed or dotted either side of the label.
  target: number
  chip: { width: number; height: number }
}

export function roomForLabel(question: RoomQuestion): Room {
  const font = {
    size: question.fontSize ?? 12,
    weight: question.bold ? ('bold' as const) : ('normal' as const),
    family: question.fontFamily
  }
  const horizontal = question.direction === 'horizontal'
  const chip = labelChipSize(question.label, font)
  return {
    minimum: labelNeededGap(question.label, font, horizontal, {
      startMarker: question.startMarker,
      endMarker: question.endMarker,
      position: question.position
    }),
    target: labelTargetGap(question.label, font, horizontal),
    chip: { width: Math.round(chip.width * 10) / 10, height: Math.round(chip.height * 10) / 10 }
  }
}
