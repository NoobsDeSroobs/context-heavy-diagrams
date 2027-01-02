// What the exports that render from data are given (SVG, HTML, draw.io): the diagram as it is shown,
// and the switches and preferences that shape it, which the file does not hold (ADR 0201).
import type { DiagramFile } from '@shared/diagram'
import type { PortalMarkKind } from '@shared/portals/portals'
import type { Theme } from '@shared/styling/theme'
import { filterToVisible } from '@shared/visibility/filterToVisible'
import type { DiagramState } from '../canvas/diagramStore'
import { toDiagramFile } from '../document/diagramConversion'

export interface Shown {
  theme: Theme
  enabledHighlightIds: string[]
  // The gates where edges cross a container's border.
  crossings: boolean
  animate: boolean
  edgeStraightSegmentLength: number
  portalMark?: PortalMarkKind
  // The font the app draws this diagram in.
  fontFamily?: string
}

// Only what is not hidden (ADR 0194), in the direction set on screen, without the stories, and with
// the size React Flow measured where none is stored.
export function shownDiagram(state: DiagramState, hiddenSetIds: ReadonlySet<string>): DiagramFile {
  const nodes = state.nodes.map((n) =>
    n.width == null && n.measured?.width != null && n.measured.height != null
      ? { ...n, width: n.measured.width, height: n.measured.height }
      : n
  )
  const file = toDiagramFile({
    ...state,
    nodes,
    stories: [],
    defaultEdgeDirectionSetId: state.activeEdgeDirectionSetId
  })
  return filterToVisible(file, hiddenSetIds)
}
