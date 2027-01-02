import type { DiagramFile } from '@shared/diagram'
import { renderDiagramDrawio, type DrawioExport } from '@shared/export/drawio'
import { collectIconRefs, iconKey, type IconAsset } from '@shared/export/renderDiagram'
import { loadIconAsset } from './iconAssets'
import type { Shown } from './shown'

export interface DrawioExportParams {
  diagramPath: string | null
  title?: string
}

// Resolves every icon the diagram draws, then renders. An icon that cannot be read is
// left out, not fatal, as in the SVG export.
export async function buildDiagramDrawio(
  diagram: DiagramFile,
  shown: Shown,
  params: DrawioExportParams
): Promise<DrawioExport> {
  const icons = new Map<string, IconAsset>()
  await Promise.all(
    collectIconRefs(diagram, []).map(async (icon) => {
      const asset = await loadIconAsset(icon, params.diagramPath)
      if (asset) icons.set(iconKey(icon), asset)
    })
  )
  return renderDiagramDrawio(diagram, {
    theme: shown.theme,
    enabledHighlightIds: shown.enabledHighlightIds,
    icons,
    fontFamily: shown.fontFamily,
    title: params.title
  })
}
