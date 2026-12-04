import type { DiagramFile } from '@shared/diagram'
import type { Theme } from '@shared/styling/theme'
import type { PortalMarkKind } from '@shared/portals/portals'
import { renderDiagramHtml } from '@shared/export/html'
import {
  collectIconRefs,
  defaultLegendItems,
  iconKey,
  type IconAsset
} from '@shared/export/renderDiagram'
import { loadIconAsset } from './iconAssets'

export interface HtmlExportParams {
  theme: Theme
  enabledHighlightIds: string[]
  crossings: boolean
  animate: boolean
  edgeStraightSegmentLength: number
  portalMark?: PortalMarkKind
  diagramPath: string | null
  // The font the app draws this diagram in, when the diagram has none of its own.
  fontFamily?: string
  title: string
  madeWith?: string
}

// The notes the page holds, by node id: read through main, which reads only inside the diagram's
// own folder (ADR 0115), since the page is a file that gets shared. An unsaved diagram has no folder,
// so its notes are left out.
async function loadNotes(
  diagram: DiagramFile,
  diagramPath: string | null
): Promise<Map<string, string>> {
  const notes = new Map<string, string>()
  if (!diagramPath) return notes
  const paths = [...new Set(diagram.nodes.flatMap((n) => (n.data.notes ? [n.data.notes] : [])))]
  if (paths.length === 0) return notes
  const found = await window.api.readNotesForExport(diagramPath, paths)
  for (const node of diagram.nodes) {
    const text = node.data.notes ? found[node.data.notes] : undefined
    if (text !== undefined && text.trim() !== '') notes.set(node.id, text)
  }
  return notes
}

// Resolves the icons and the notes, then writes the page. An icon that cannot be read is left out,
// not fatal, as in the other exports.
export async function buildDiagramHtml(
  diagram: DiagramFile,
  params: HtmlExportParams
): Promise<string> {
  const legendItems = defaultLegendItems(diagram, params.enabledHighlightIds)
  const icons = new Map<string, IconAsset>()
  await Promise.all(
    collectIconRefs(diagram, legendItems).map(async (icon) => {
      const asset = await loadIconAsset(icon, params.diagramPath)
      if (asset) icons.set(iconKey(icon), asset)
    })
  )
  return renderDiagramHtml(diagram, {
    theme: params.theme,
    icons,
    notes: await loadNotes(diagram, params.diagramPath),
    enabledHighlightIds: params.enabledHighlightIds,
    crossings: params.crossings,
    animate: params.animate,
    edgeStraightSegmentLength: params.edgeStraightSegmentLength,
    portalMark: params.portalMark,
    fontFamily: params.fontFamily,
    title: params.title,
    madeWith: params.madeWith
  })
}
