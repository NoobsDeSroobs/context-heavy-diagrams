import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { parseDiagram, type DiagramFile } from '../shared/diagram/index.ts'
import { containedPath } from '../main/containedPath.ts'
import { cleanIcon } from '../shared/icons/cleanIcon.ts'
import { installedIconOf } from '../shared/icons/iconRefs.ts'
import { iconName } from '../shared/icons/names.ts'
import { iconPlace } from '../shared/icons/pack.ts'
import { highlightId } from '../shared/tagging/highlights.ts'
import type { LegendCorner } from '../shared/preferences/preferences.ts'
import {
  collectIconRefs,
  DEFAULT_SVG_EXPORT_OPTIONS,
  defaultLegendItems,
  iconKey,
  renderDiagramSvg,
  type IconAsset,
  type SvgExportOptions
} from '../shared/export/renderDiagram.ts'
import { renderDiagramDrawio } from '../shared/export/drawio.ts'
import { renderDiagramHtml } from '../shared/export/html.ts'
import type { ExportFormat } from '../shared/export/exportMark.ts'
import { cliLog } from './verbose.ts'
import { MAX_PNG_SIDE, renderPng, type PngResult } from './pngRender.ts'

// `chd export` (ADR 0124): a .chd file to an SVG image without opening the app, so a README or a
// wiki image can be regenerated whenever the diagram changes, to a draw.io file, or to a read-only HTML page
// (docs/architecture/export.md).
// Bundled into resources/cli/export.mjs by scripts/build-cli.mjs; chd.mjs loads it only for this
// command. Read-only on the diagram, so the stale-edit rule (ADR 0109) does not apply; the output
// must be an .svg, .drawio or .html, so it can never overwrite a diagram.

export const EXPORT_USAGE = `Usage: chd export <file.chd> [options]

  --format svg|png|drawio|html  What to write (default: from the -o extension, else svg)
  -o, --output <file>       Where to write (default: next to the diagram, same name). '-' is stdout.
  --theme light|dark        Which look to draw (default: light)
  --highlight <key[=value]> Draw a highlight as if it were switched on (repeatable); 'key' alone
                            switches on every value of that key
  --icon-packs <folder>     The icon-packs folder, to draw the icons of installed packs as the app
                            does (the icon manager shows its path); without it they are left out
 svg and png:
  --padding <px>            Margin around the drawing (default: ${DEFAULT_SVG_EXPORT_OPTIONS.paddingPx})
  --background <value>      'theme' (default), 'transparent' or a colour such as #ffffff
  --no-legend               Leave the legend out
  --legend-corner <corner>  bottom-left (default), bottom-right, top-left or top-right

Writes an .svg next to the diagram (or where -o says), so an image in a README or wiki can be
regenerated whenever the diagram changes. With --format drawio (or an output ending in .drawio) it
writes a draw.io / diagrams.net file instead; what draw.io cannot hold is listed on stderr. With
--format png (or an output ending in .png) it writes a picture: text is drawn in a bundled font
(Inter), not the diagram's own, and a drawing longer than ${MAX_PNG_SIDE} px is scaled down. With
--format html (or an output ending in .html) it writes one self-contained page that anyone can open
in a browser to read the diagram: click or hover an element for its tags and notes, switch
highlights, gates and edge animation, and search. The notes come from the files beside the diagram
(inside its folder only). The page makes no network request. It needs no display and only reads the
diagram; it never overwrites a diagram.

Exit codes: 0 ok, 1 if the file can't be read or written, 2 usage error.
`

const CORNERS: LegendCorner[] = ['bottom-left', 'bottom-right', 'top-left', 'top-right']
const MAX_ICON_BYTES = 2_000_000

export interface ExportEnv {
  // Folder of the bundled built-in icons (Tabler's `icons/outline`), if this install has them.
  iconDir?: string
}

type Format = ExportFormat

interface Parsed {
  input: string
  output?: string
  format?: Format
  // The options that only mean something for an SVG or a PNG, so asking for them with draw.io or HTML is an error.
  imageOnly: string[]
  theme: 'light' | 'dark'
  paddingPx: number
  background: SvgExportOptions['background']
  legend: boolean
  corner: LegendCorner
  highlights: string[]
  iconPacks?: string
}

class UsageError extends Error {}

function parseArgs(args: string[]): Parsed {
  const parsed: Parsed = {
    input: '',
    imageOnly: [],
    theme: 'light',
    paddingPx: DEFAULT_SVG_EXPORT_OPTIONS.paddingPx,
    background: 'theme',
    legend: true,
    corner: 'bottom-left',
    highlights: []
  }
  const value = (i: number, flag: string): string => {
    if (i + 1 >= args.length) throw new UsageError(`${flag} needs a value`)
    return args[i + 1]
  }
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (arg === '-o' || arg === '--output') {
      parsed.output = value(i, arg)
      i += 1
    } else if (arg === '--format') {
      const v = value(i, arg)
      if (v !== 'svg' && v !== 'png' && v !== 'drawio' && v !== 'html')
        throw new UsageError(`--format must be svg, png, drawio or html`)
      parsed.format = v
      i += 1
    } else if (arg === '--theme') {
      const v = value(i, arg)
      if (v !== 'light' && v !== 'dark') throw new UsageError(`--theme must be light or dark`)
      parsed.theme = v
      i += 1
    } else if (arg === '--padding') {
      parsed.imageOnly.push(arg)
      const n = Number(value(i, arg))
      if (!Number.isFinite(n) || n < 0)
        throw new UsageError('--padding must be a number of 0 or more')
      parsed.paddingPx = n
      i += 1
    } else if (arg === '--background') {
      parsed.imageOnly.push(arg)
      const v = value(i, arg)
      if (v === 'theme' || v === 'transparent') parsed.background = v
      else if (/^#[0-9a-fA-F]{3,8}$/.test(v)) parsed.background = { color: v }
      else throw new UsageError(`--background must be theme, transparent or a #hex colour`)
      i += 1
    } else if (arg === '--no-legend') {
      parsed.imageOnly.push(arg)
      parsed.legend = false
    } else if (arg === '--legend-corner') {
      parsed.imageOnly.push(arg)
      const v = value(i, arg) as LegendCorner
      if (!CORNERS.includes(v))
        throw new UsageError(`--legend-corner must be one of ${CORNERS.join(', ')}`)
      parsed.corner = v
      i += 1
    } else if (arg === '--highlight') {
      parsed.highlights.push(value(i, arg))
      i += 1
    } else if (arg === '--icon-packs') {
      parsed.iconPacks = value(i, arg)
      i += 1
    } else if (arg.startsWith('-') && arg !== '-') {
      throw new UsageError(`unknown option '${arg}'`)
    } else if (parsed.input === '') {
      parsed.input = arg
    } else {
      throw new UsageError(`unexpected argument '${arg}'`)
    }
  }
  if (parsed.input === '') throw new UsageError('no diagram file given')
  return parsed
}

// `key=value` switches on that one highlight, `key` every highlight of that key. The value is
// compared as text and as JSON, so `risk=high` and `tier=1` both work.
function enabledHighlightIds(diagram: DiagramFile, requested: string[]): string[] {
  const ids = new Set<string>()
  for (const spec of requested) {
    const eq = spec.indexOf('=')
    const key = eq === -1 ? spec : spec.slice(0, eq)
    const wanted = eq === -1 ? undefined : spec.slice(eq + 1)
    for (const h of diagram.highlights ?? []) {
      if (h.key !== key) continue
      if (
        wanted === undefined ||
        String(h.value) === wanted ||
        JSON.stringify(h.value) === wanted
      ) {
        ids.add(highlightId(h))
      }
    }
  }
  return [...ids]
}

// The notes of an HTML page, by node id. A note path stored in the diagram is untrusted (ADR 0115) and
// the page is a file that gets shared, so a note is read only from inside the diagram's folder, as a
// text file of a reasonable size; any other is left out with a warning.
const MAX_NOTE_BYTES = 1_000_000

function loadNotes(
  diagram: DiagramFile,
  diagramDir: string,
  warn: (message: string) => void
): Map<string, string> {
  const notes = new Map<string, string>()
  for (const node of diagram.nodes) {
    const path = node.data.notes
    if (!path) continue
    const full = containedPath(diagramDir, path)
    if (!full) {
      warn(`note '${path}' skipped: not inside the diagram's folder`)
      continue
    }
    try {
      if (statSync(full).size > MAX_NOTE_BYTES) {
        warn(`note '${path}' skipped: larger than ${MAX_NOTE_BYTES} bytes`)
        continue
      }
      const text = readFileSync(full, 'utf-8')
      if (text.trim() !== '') notes.set(node.id, text)
    } catch {
      warn(`note '${path}' skipped: not readable`)
    }
  }
  return notes
}

// An icon of a pack, as the app draws it: its file cleaned by the same function (ADR 0188), still
// with the marks the export numbers the ids at. Undefined, with a warning, when it cannot be had.
function svgAsset(
  svg: string,
  place: string,
  warn: (message: string) => void
): IconAsset | undefined {
  const markup = cleanIcon(svg)
  if (markup === null) {
    warn(`icon '${place}' skipped: not a drawable SVG`)
    return undefined
  }
  return { kind: 'svg', markup, place }
}

// Icons the diagram names, read from disk. A built-in icon comes from the bundled Tabler set, an
// installed one from the icon-packs folder when --icon-packs gives it; both are cleaned as the app
// cleans them, so the export looks as the app does. A custom icon is a path stored in the diagram,
// which is untrusted (ADR 0115) and ends up inside a file that gets shared, so it must stay inside
// the diagram's folder and be a PNG or SVG; the app's own read-only display follows outside paths,
// an exported file must not carry them away. An icon that cannot be read is left out of the image.
async function loadIcons(
  diagram: DiagramFile,
  diagramDir: string,
  legendItems: ReturnType<typeof defaultLegendItems>,
  env: ExportEnv,
  iconPacks: string | undefined,
  warn: (message: string) => void
): Promise<Map<string, IconAsset>> {
  const icons = new Map<string, IconAsset>()
  let packFolders: Map<string, string> | undefined
  for (const icon of collectIconRefs(diagram, legendItems)) {
    try {
      if (icon.source === 'builtin') {
        if (!env.iconDir || !/^[a-z0-9-]+$/.test(icon.id)) continue
        const file = join(env.iconDir, `${icon.id}.svg`)
        const place = installedIconOf(icon)
        if (existsSync(file) && place) {
          const asset = svgAsset(
            readFileSync(file, 'utf-8'),
            iconPlace(place.pack, place.path),
            warn
          )
          if (asset) icons.set(iconKey(icon), asset)
        }
        continue
      }
      if (icon.source === 'installed') {
        const place = iconPlace(icon.pack, icon.path)
        if (!iconPacks) {
          warn(`icon '${place}' skipped: give --icon-packs <folder> to draw installed icons`)
          continue
        }
        // Loaded only here: the pack store reaches the app's "@shared" alias, which a plain Node
        // run of the server's tests does not have, and an export without installed icons needs none.
        const { packFoldersByName, readPackIcon } = await import('../main/icons/packStore.ts')
        packFolders ??= await packFoldersByName(iconPacks)
        const folder = packFolders.get(icon.pack)
        if (folder === undefined) {
          warn(`icon '${place}' skipped: no pack named '${icon.pack}' in '${iconPacks}'`)
          continue
        }
        const read = await readPackIcon(iconPacks, folder, icon.path)
        if (!read.ok) {
          warn(
            `icon '${place}' skipped: ${read.reason === 'no-icon' ? 'no such icon in the pack' : read.reason}`
          )
          continue
        }
        const asset = svgAsset(read.svg, place, warn)
        if (asset) icons.set(iconKey(icon), asset)
        continue
      }
      const full = containedPath(diagramDir, icon.path)
      const ext = extname(icon.path).toLowerCase()
      if (!full || (ext !== '.png' && ext !== '.svg')) {
        warn(`icon '${icon.path}' skipped: not a PNG or SVG inside the diagram's folder`)
        continue
      }
      const bytes = readFileSync(full)
      if (bytes.length > MAX_ICON_BYTES) {
        warn(`icon '${icon.path}' skipped: larger than ${MAX_ICON_BYTES} bytes`)
        continue
      }
      const mime = ext === '.png' ? 'image/png' : 'image/svg+xml'
      icons.set(iconKey(icon), {
        kind: 'image',
        dataUrl: `data:${mime};base64,${bytes.toString('base64')}`
      })
    } catch {
      warn(`icon '${iconName(icon)}' skipped: not readable`)
    }
  }
  return icons
}

// What one export is asked for, the same from the command line and from the MCP server (ADR 0138).
export interface ExportRequest {
  diagram: DiagramFile
  // The folder the diagram is in: notes and icons are read from inside it only (ADR 0115).
  diagramDir: string
  title: string
  format: Format
  theme: 'light' | 'dark'
  // The options below apply to an SVG and a PNG.
  paddingPx: number
  background: SvgExportOptions['background']
  legend: boolean
  corner: LegendCorner
  highlights: string[]
  iconPacks?: string
}

export interface ExportResult {
  format: Format
  // An SVG, a draw.io file or an HTML page.
  text?: string
  // A PNG, with the mark of an export in it.
  png?: PngResult
  // What was left out or lost, one line each.
  warnings: string[]
}

export const EXPORT_EXTENSION: Record<Format, string> = {
  svg: '.svg',
  png: '.png',
  drawio: '.drawio',
  html: '.html'
}

// One implementation behind `chd export` and the server's export_diagram: the diagram as the format,
// plus what could not be drawn. Reads the notes and icons the diagram names, from inside its folder;
// writes nothing.
export async function renderExport(
  request: ExportRequest,
  env: ExportEnv = {}
): Promise<ExportResult> {
  const { diagram, diagramDir, title, format } = request
  const warnings: string[] = []
  const warn = (message: string): void => {
    warnings.push(message)
  }
  const enabled = enabledHighlightIds(diagram, request.highlights)
  if (format === 'drawio') {
    const result = renderDiagramDrawio(diagram, {
      theme: request.theme,
      enabledHighlightIds: enabled,
      icons: await loadIcons(diagram, diagramDir, [], env, request.iconPacks, warn),
      title
    })
    for (const note of result.notes) warn(`note: ${note}`)
    return { format, text: result.xml, warnings }
  }
  if (format === 'html') {
    const legendItems = defaultLegendItems(diagram, enabled)
    const text = renderDiagramHtml(diagram, {
      theme: request.theme,
      icons: await loadIcons(diagram, diagramDir, legendItems, env, request.iconPacks, warn),
      notes: loadNotes(diagram, diagramDir, warn),
      enabledHighlightIds: enabled,
      edgeStraightSegmentLength: DEFAULT_SVG_EXPORT_OPTIONS.edgeStraightSegmentLength,
      title,
      madeWith: `Context-Heavy Diagrams (chd export) on ${new Date().toISOString().slice(0, 10)}`
    })
    return { format, text, warnings }
  }
  const legendItems = request.legend ? defaultLegendItems(diagram, enabled) : []
  const svg = renderDiagramSvg(diagram, {
    theme: request.theme,
    paddingPx: request.paddingPx,
    background: request.background,
    legend: legendItems.length > 0 ? { items: legendItems, corner: request.corner } : undefined,
    enabledHighlightIds: enabled,
    edgeStraightSegmentLength: DEFAULT_SVG_EXPORT_OPTIONS.edgeStraightSegmentLength,
    icons: await loadIcons(diagram, diagramDir, legendItems, env, request.iconPacks, warn),
    title
  })
  if (format === 'svg') return { format, text: svg, warnings }
  const png = await renderPng(svg)
  if (png.scaledDown)
    warn(
      `the picture is larger than ${MAX_PNG_SIDE} px and was scaled down to ${png.width} x ${png.height}`
    )
  warn("text is drawn in the bundled font (Inter), not in the diagram's own")
  return { format, png, warnings }
}

export async function runExport(args: string[], env: ExportEnv = {}): Promise<number> {
  let parsed: Parsed
  try {
    parsed = parseArgs(args)
  } catch (error) {
    if (!(error instanceof UsageError)) throw error
    console.error(`chd: ${error.message}\n\n${EXPORT_USAGE}`)
    return 2
  }

  // The format is the --format option, else what the output file's extension says, else SVG.
  const fromExtension = (): Format | undefined => {
    if (!parsed.output || parsed.output === '-') return undefined
    const ext = extname(parsed.output).toLowerCase()
    return (Object.keys(EXPORT_EXTENSION) as Format[]).find((f) => EXPORT_EXTENSION[f] === ext)
  }
  const format: Format = parsed.format ?? fromExtension() ?? 'svg'
  if ((format === 'drawio' || format === 'html') && parsed.imageOnly.length > 0) {
    console.error(
      `chd: ${parsed.imageOnly.join(', ')} only apply to an SVG or a PNG, not to --format ${format}\n\n${EXPORT_USAGE}`
    )
    return 2
  }
  const extension = EXPORT_EXTENSION[format]

  let iconPacks: string | undefined
  if (parsed.iconPacks !== undefined) {
    iconPacks = resolve(parsed.iconPacks)
    if (!existsSync(iconPacks) || !statSync(iconPacks).isDirectory()) {
      console.error(`chd: --icon-packs: '${parsed.iconPacks}' is not a folder

${EXPORT_USAGE}`)
      return 2
    }
  }

  const input = resolve(parsed.input)
  let diagram: DiagramFile
  try {
    diagram = parseDiagram(readFileSync(input, 'utf-8'))
  } catch (error) {
    console.error(
      `chd: can't read '${parsed.input}': ${error instanceof Error ? error.message : error}`
    )
    return 1
  }

  const output =
    parsed.output === '-'
      ? '-'
      : resolve(parsed.output ?? join(dirname(input), basename(input, extname(input)) + extension))
  if (output !== '-' && extname(output).toLowerCase() !== extension) {
    const article = format === 'html' || format === 'svg' ? 'an' : 'a'
    console.error(
      `chd: the output must be ${article} ${extension} file (it never overwrites a diagram): '${output}'`
    )
    return 2
  }

  cliLog().debug(
    `export: ${basename(input)} as ${format} to ${output === '-' ? 'standard output' : basename(output)}`
  )
  let result: ExportResult
  try {
    result = await renderExport(
      {
        diagram,
        diagramDir: dirname(input),
        title: basename(input, extname(input)),
        format,
        theme: parsed.theme,
        paddingPx: parsed.paddingPx,
        background: parsed.background,
        legend: parsed.legend,
        corner: parsed.corner,
        highlights: parsed.highlights,
        iconPacks
      },
      env
    )
  } catch (error) {
    console.error(
      `chd: can't draw '${parsed.input}': ${error instanceof Error ? error.message : error}`
    )
    return 1
  }
  for (const message of result.warnings) console.error(`chd: ${message}`)
  const content: string | Uint8Array = result.png ? result.png.png : (result.text ?? '')

  if (output === '-') {
    process.stdout.write(content)
    return 0
  }
  try {
    writeFileSync(output, content, typeof content === 'string' ? 'utf-8' : undefined)
  } catch (error) {
    console.error(`chd: can't write '${output}': ${error instanceof Error ? error.message : error}`)
    return 1
  }
  console.log(output)
  return 0
}
