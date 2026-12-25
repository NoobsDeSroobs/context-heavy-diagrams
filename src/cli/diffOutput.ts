// What `chd diff` and the MCP server's diff_diagrams draw of a comparison (ADR 0138): the page, or
// the same as a still picture, SVG or PNG. Reads the icons the compared diagrams name, from inside
// the diagram's folder (ADR 0115). Writes nothing.
import { renderCompareHtml } from '../shared/export/compareHtml.ts'
import { renderCompareSvg } from '../shared/export/compareSvg.ts'
import { DEFAULT_SVG_EXPORT_OPTIONS } from '../shared/export/renderDiagram.ts'
import type { Compared } from '../shared/compare/report.ts'
import { loadIcons, type ExportEnv } from './loadIcons.ts'
import { MAX_PNG_SIDE, renderPng, type PngResult } from './pngRender.ts'

export const DIFF_DRAWINGS = ['html', 'svg', 'png'] as const
export type DiffDrawing = (typeof DIFF_DRAWINGS)[number]

export interface DiffDrawingRequest {
  format: DiffDrawing
  compared: Compared
  diagramDir: string
  // What is compared, without folders: the result gets shared.
  heading: string
  theme: 'light' | 'dark'
  iconPacks?: string
  // What the page's footer says made it.
  source: string
}

export type DiffDrawingResult = { warnings: string[] } & (
  { format: 'html' | 'svg'; text: string; png?: undefined } | { format: 'png'; png: PngResult }
)

export async function renderDiffDrawing(
  request: DiffDrawingRequest,
  env: ExportEnv = {}
): Promise<DiffDrawingResult> {
  const { format, compared } = request
  const warnings: string[] = []
  const icons = await loadIcons(
    compared.classification.view,
    request.diagramDir,
    [],
    env,
    request.iconPacks,
    (message) => warnings.push(message)
  )
  const options = {
    theme: request.theme,
    icons,
    heading: request.heading,
    edgeStraightSegmentLength: DEFAULT_SVG_EXPORT_OPTIONS.edgeStraightSegmentLength
  }
  if (format === 'html') {
    const text = renderCompareHtml(compared, {
      ...options,
      madeWith: `Context-Heavy Diagrams (${request.source}) on ${new Date().toISOString().slice(0, 10)}`
    })
    return { format, text, warnings }
  }
  const svg = renderCompareSvg(compared, options)
  if (format === 'svg') return { format, text: svg, warnings }
  const png = await renderPng(svg)
  if (png.scaledDown) {
    warnings.push(
      `the picture is larger than ${MAX_PNG_SIDE} px and was scaled down to ${png.width} x ${png.height}`
    )
  }
  warnings.push("text is drawn in the bundled font (Inter), not in the diagram's own")
  return { format, png, warnings }
}
