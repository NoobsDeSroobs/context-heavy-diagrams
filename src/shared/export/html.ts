import type { DiagramFile, HighlightDefinition, JsonValue } from '../diagram/index.ts'
import { highlightId, isTransparentHighlight } from '../tagging/highlights.ts'
import { HTML_MARK_TAG } from './exportMark.ts'
import type { Theme } from '../styling/theme.ts'
import type { PortalMarkKind } from '../portals/portals.ts'
import {
  defaultLegendItems,
  renderDiagramSvg,
  type IconAsset,
  type PageMarks
} from './renderDiagram.ts'
import { escapeHtml, noteSearchText, noteToHtml } from './htmlNotes.ts'
import { PAGE_SCRIPT } from './htmlPageScript.ts'
import { PAGE_STYLE } from './htmlPageStyle.ts'
import { sha256Base64 } from './sha256.ts'

// The HTML export: a diagram as one self-contained page that someone without the app opens in a
// browser. It is a static snapshot of what the app shows when the export is made, in the theme the
// app shows: the drawing is the shared SVG renderer's, the notes are written as cleaned HTML here, and
// the page's one script only switches classes on what is already there (htmlPageScript.ts). Nothing in
// the page points outside it and it makes no request; its content security policy allows only that script,
// by its hash. Pure, so the app and `chd export` give the same page.

export interface HtmlExportOptions {
  theme: Theme
  // Icons by iconKey, as for the SVG.
  icons: Map<string, IconAsset>
  // The Markdown of each element's note, by node id; the caller reads the files.
  notes: ReadonlyMap<string, string>
  // Highlights that are on when the page opens (as in the app).
  enabledHighlightIds?: string[]
  // Whether the gates where an edge crosses a container's border are on when the page opens.
  crossings?: boolean
  // Whether edges move when the page opens.
  animate?: boolean
  edgeStraightSegmentLength: number
  portalMark?: PortalMarkKind
  fontFamily?: string
  title: string
  // What the footer says made it, for example 'Context-Heavy Diagrams 0.18.0 on 2026-12-04'; left out
  // when absent, so the output stays the same for the same inputs.
  madeWith?: string
}

// A colour from the file goes into a style attribute: only the plain forms are kept.
export function safeColor(color: string): string {
  return /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,24}|(rgb|hsl)a?\([0-9.,%\s/]{1,40}\))$/.test(color)
    ? color
    : '#9aa0a6'
}

function valueText(value: JsonValue): string {
  return typeof value === 'string' ? value : JSON.stringify(value)
}

// The highlights the page offers, in order: what `data-hl` on the drawing counts by.
export function pageHighlights(diagram: DiagramFile): HighlightDefinition[] {
  return (diagram.highlights ?? []).filter((h) => !isTransparentHighlight(h))
}

interface Tag {
  key: string
  value: string
  color: string
}

function tagsOf(
  metadata: Record<string, { value: JsonValue }> | undefined,
  highlights: readonly HighlightDefinition[]
): Tag[] {
  const tags: Tag[] = []
  for (const [key, entry] of Object.entries(metadata ?? {})) {
    if (!entry || entry.value === undefined || entry.value === null || entry.value === 'N/A')
      continue
    const h = highlights.find(
      (x) => x.key === key && JSON.stringify(x.value) === JSON.stringify(entry.value)
    )
    tags.push({ key, value: valueText(entry.value), color: safeColor(h?.color ?? '#9aa0a6') })
  }
  return tags
}

const chipsHtml = (tags: Tag[]): string =>
  tags.length === 0
    ? ''
    : `<div class="chips">${tags
        .map(
          (t) =>
            `<span class="chip"><span class="swatch" style="background:${t.color}"></span>${escapeHtml(t.key)}: ${escapeHtml(t.value)}</span>`
        )
        .join('')}</div>`

// Only the file's own name of a linked diagram: the folders around it are the author's.
const fileNameOf = (path: string): string => path.split(/[\\/]/).pop() ?? path

export function renderDiagramHtml(diagram: DiagramFile, options: HtmlExportOptions): string {
  const highlights = pageHighlights(diagram)
  const enabled = new Set(options.enabledHighlightIds ?? [])
  const nodes = new Map(diagram.nodes.map((n) => [n.id, n]))
  const labelOf = (id: string): string => nodes.get(id)?.data.label ?? ''

  // The visibility sets the page offers (ADR 0194): those with something drawn in them. What was
  // hidden when the page was made is already gone (filterToVisible).
  const drawn = [...diagram.nodes, ...diagram.edges]
  const sets = (diagram.visibilitySets ?? [])
    .map((set) => ({
      set,
      count: drawn.filter((el) => el.visibilitySetIds?.includes(set.id)).length
    }))
    .filter((s) => s.count > 0)
  // What a note's link can lead to: only what this page draws.
  const targets = {
    items: new Set(drawn.map((el) => el.id)),
    sets: new Map(sets.map((s, index) => [s.set.id, index]))
  }

  const templates: string[] = []
  const search = new Map<string, string>()

  for (const node of diagram.nodes) {
    const markdown = options.notes.get(node.id)
    const selectable =
      node.type === 'entity' ||
      node.type === 'container' ||
      node.type === 'stencil' ||
      (node.type === 'text' && markdown !== undefined)
    if (!selectable) continue
    const tags = tagsOf(node.metadata, highlights)
    const note = markdown ? noteToHtml(markdown, targets) : ''
    const label = node.data.label ?? ''
    const kind = node.type === 'stencil' ? (node.data.kind ?? 'stencil') : (node.type ?? 'entity')
    const linked = node.data.linkedDiagram
    const link = linked
      ? `<p class="muted">Links to another diagram: ${escapeHtml(fileNameOf(linked))}</p>`
      : ''
    templates.push(
      `<template id="t-${escapeHtml(node.id)}"><h2>${escapeHtml(label || '(no label)')}</h2><p class="kind">${escapeHtml(kind)}</p>${chipsHtml(tags)}${note ? `<div class="note">${note}</div>` : ''}${link}</template>`
    )
    search.set(
      node.id,
      [label, ...tags.flatMap((t) => [t.key, t.value]), markdown ? noteSearchText(markdown) : '']
        .join(' ')
        .toLowerCase()
    )
  }
  for (const edge of diagram.edges) {
    const tags = tagsOf(edge.metadata, highlights)
    const label = edge.label ?? ''
    if (label === '' && tags.length === 0) continue
    templates.push(
      `<template id="t-${escapeHtml(edge.id)}"><h2>${escapeHtml(label || '(no label)')}</h2><p class="kind">connection: ${escapeHtml(labelOf(edge.source))} → ${escapeHtml(labelOf(edge.target))}</p>${chipsHtml(tags)}</template>`
    )
    search.set(edge.id, [label, ...tags.flatMap((t) => [t.key, t.value])].join(' ').toLowerCase())
  }

  const setsOf = (ids: readonly string[] | undefined): number[] =>
    (ids ?? []).flatMap((id) => targets.sets.get(id) ?? [])
  // What the script reads to hide: the sets of each element and connection that can be hidden, the
  // elements first, since a connection goes with either of its ends.
  const members: string[] = []
  const inSets = new Set<string>()
  for (const node of diagram.nodes) {
    const own = setsOf(node.visibilitySetIds)
    if (own.length === 0) continue
    inSets.add(node.id)
    members.push(`<i data-id="${escapeHtml(node.id)}" data-vis="${own.join(' ')}"></i>`)
  }
  for (const edge of diagram.edges) {
    const own = setsOf(edge.visibilitySetIds)
    if (own.length === 0 && !inSets.has(edge.source) && !inSets.has(edge.target)) continue
    members.push(
      `<i data-id="${escapeHtml(edge.id)}" data-vis="${own.join(' ')}" data-from="${escapeHtml(edge.source)}" data-to="${escapeHtml(edge.target)}"></i>`
    )
  }

  const page: PageMarks = { highlights, search }
  const legendItems = defaultLegendItems(diagram, [...enabled])
  const svg = renderDiagramSvg(diagram, {
    theme: options.theme,
    paddingPx: 24,
    background: 'theme',
    legend: legendItems.length > 0 ? { items: legendItems, corner: 'bottom-left' } : undefined,
    enabledHighlightIds: [...enabled],
    edgeStraightSegmentLength: options.edgeStraightSegmentLength,
    icons: options.icons,
    fontFamily: options.fontFamily,
    title: options.title,
    crossings: true,
    portalMark: options.portalMark,
    page
  })

  const groups: { key: string; items: { index: number; h: HighlightDefinition }[] }[] = []
  highlights.forEach((h, index) => {
    let group = groups.find((g) => g.key === h.key)
    if (!group) groups.push((group = { key: h.key, items: [] }))
    group.items.push({ index, h })
  })
  const highlightsHtml = groups
    .map(
      (g) =>
        `<details open><summary><input type="checkbox" class="all" aria-label="Toggle all ${escapeHtml(g.key)}"><span>${escapeHtml(g.key)}</span></summary>${g.items
          .map(({ index, h }) => {
            const color = safeColor(h.color)
            const checked = enabled.has(highlightId(h)) ? ' checked' : ''
            return `<label class="hl"><input type="checkbox" data-hl="${index}" data-color="${color}"${checked}><span class="swatch" style="background:${color}"></span> ${escapeHtml(h.value === null ? '(no value)' : valueText(h.value))}</label>`
          })
          .join('')}</details>`
    )
    .join('')

  // Above the highlights, as the app stacks the two panels.
  const setsHtml =
    sets.length === 0
      ? ''
      : `<section class="sets"><h3>Visibility sets</h3>${sets
          .map(
            ({ set, count }, index) =>
              `<label class="set"><input type="checkbox" data-set="${index}" checked> <span>${escapeHtml(set.name)}</span> <span class="muted">${count}</span></label>`
          )
          .join('')}</section>`
  const left = setsHtml + (groups.length === 0 ? '' : `<h3>Highlights</h3>${highlightsHtml}`)

  const hasGates = svg.includes('chd-crossing-gate')
  const hasMotion = svg.includes('chd-flow') || svg.includes('chd-pulse')
  const hash = sha256Base64(PAGE_SCRIPT)
  const title = escapeHtml(options.title)
  const policy = `default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; script-src 'sha256-${hash}'`

  return `<!doctype html>
<html lang="en" data-theme="${options.theme}">
<head>
<meta charset="utf-8">
${HTML_MARK_TAG}
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<title>${title}</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<header><div class="crumbs">${title}</div><input id="search" type="search" placeholder="Search elements" aria-label="Search elements"><label class="tool"><input type="checkbox" id="gates"${hasGates ? '' : ' disabled'}${hasGates && options.crossings ? ' checked' : ''}> Gates</label><label class="tool"><input type="checkbox" id="anim"${hasMotion ? '' : ' disabled'}${hasMotion && options.animate !== false ? ' checked' : ''}> Animate</label><button class="tool" id="fit" type="button">Fit</button></header>
<main${left === '' ? ' class="no-left"' : ''}>
${left === '' ? '' : `<aside class="left">${left}</aside>`}
<div id="stage" aria-label="Diagram">${svg}</div>
<aside class="right" id="panel"></aside>
</main>
<div id="tip" hidden></div>
<footer><span>${escapeHtml(options.madeWith ?? '')}</span><span>Read-only page. It makes no network requests.</span></footer>
<div id="members" hidden>${members.join('')}</div>
<template id="t-root"><h2>${title}</h2><p class="muted">Click an element or a connection to read its tags and notes, or hover to peek. Drag to pan, scroll to zoom.</p></template>
${templates.join('\n')}
<script>${PAGE_SCRIPT}</script>
</body>
</html>
`
}
