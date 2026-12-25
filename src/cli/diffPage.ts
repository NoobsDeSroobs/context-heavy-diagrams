// The diff page of `chd diff --format html` and of the MCP server's diff_diagrams (ADR 0138):
// reads the icons the compared diagrams name, from inside the diagram's folder (ADR 0115), and
// draws the page. Writes nothing.
import { renderCompareHtml } from '../shared/export/compareHtml.ts'
import { DEFAULT_SVG_EXPORT_OPTIONS } from '../shared/export/renderDiagram.ts'
import type { Compared } from '../shared/compare/report.ts'
import { loadIcons, type ExportEnv } from './loadIcons.ts'

export interface DiffPageRequest {
  compared: Compared
  diagramDir: string
  // What is compared, without folders: the page gets shared.
  heading: string
  theme: 'light' | 'dark'
  iconPacks?: string
  // What the footer says made it.
  source: string
}

export async function renderDiffPage(
  request: DiffPageRequest,
  env: ExportEnv = {}
): Promise<{ text: string; warnings: string[] }> {
  const warnings: string[] = []
  const icons = await loadIcons(
    request.compared.classification.view,
    request.diagramDir,
    [],
    env,
    request.iconPacks,
    (message) => warnings.push(message)
  )
  const text = renderCompareHtml(request.compared, {
    theme: request.theme,
    icons,
    heading: request.heading,
    edgeStraightSegmentLength: DEFAULT_SVG_EXPORT_OPTIONS.edgeStraightSegmentLength,
    madeWith: `Context-Heavy Diagrams (${request.source}) on ${new Date().toISOString().slice(0, 10)}`
  })
  return { text, warnings }
}
