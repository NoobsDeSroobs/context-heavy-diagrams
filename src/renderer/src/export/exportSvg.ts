import type { DiagramFile } from '@shared/diagram'
import type { LegendCorner } from '@shared/legend/legendPlacement'
import {
  collectIconRefs,
  defaultLegendItems,
  iconKey,
  renderDiagramSvg,
  type IconAsset
} from '@shared/export/renderDiagram'
import { loadIconAsset } from './iconAssets'
import type { Shown } from './shown'

export interface SvgExportParams {
  paddingPx: number
  transparentBackground: boolean
  // The fill when not transparent: the canvas's own background (the dialog previews it) or the colour
  // picked in the dialog.
  backgroundColorHex: string
  legendCorner: LegendCorner
  diagramPath: string | null
  title?: string
}

// Resolves every icon the diagram draws, then renders. A pack's icon is cleaned markup, drawn
// inline; a custom icon comes over as a data URL, drawn as an <image> (never inlined, since a
// user-supplied SVG may contain script). An icon that cannot be read is left out, not fatal.
export async function buildDiagramSvg(
  diagram: DiagramFile,
  shown: Shown,
  params: SvgExportParams
): Promise<string> {
  const legendItems = defaultLegendItems(diagram, shown.enabledHighlightIds)
  const icons = new Map<string, IconAsset>()
  await Promise.all(
    collectIconRefs(diagram, legendItems).map(async (icon) => {
      const asset = await loadIconAsset(icon, params.diagramPath)
      if (asset) icons.set(iconKey(icon), asset)
    })
  )
  return renderDiagramSvg(diagram, {
    theme: shown.theme,
    paddingPx: params.paddingPx,
    background: params.transparentBackground ? 'transparent' : { color: params.backgroundColorHex },
    legend:
      legendItems.length > 0 ? { items: legendItems, corner: params.legendCorner } : undefined,
    enabledHighlightIds: shown.enabledHighlightIds,
    edgeStraightSegmentLength: shown.edgeStraightSegmentLength,
    icons,
    fontFamily: shown.fontFamily,
    title: params.title,
    crossings: shown.crossings,
    portalMark: shown.portalMark
  })
}
