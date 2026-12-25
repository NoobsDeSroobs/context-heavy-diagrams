import { describeCount, flattenReview, reviewKey, type ReviewItem } from '../compare/classify.ts'
import {
  changeLines,
  diagramLevelNotices,
  kindName,
  STATUS_LABEL,
  withItNote
} from '../compare/format.ts'
import { describeHover, type HoverSubject } from '../compare/hover.ts'
import { matchedKeys } from '../compare/match.ts'
import { COSMETIC_COLOR, DIM_OPACITY, STATUS_COLOR, STATUS_ORDER } from '../compare/marks.ts'
import type { Compared } from '../compare/report.ts'
import type { PortalMarkKind } from '../portals/portals.ts'
import type { Theme } from '../styling/theme.ts'
import { paintColor } from './color.ts'
import { COMPARE_SCRIPT } from './compareHtmlScript.ts'
import { COMPARE_STYLE } from './compareHtmlStyle.ts'
import { HTML_MARK_TAG } from './exportMark.ts'
import { escapeHtml } from './htmlNotes.ts'
import { PAGE_STYLE } from './htmlPageStyle.ts'
import { renderDiagramSvg, type IconAsset } from './renderDiagram.ts'
import { sha256Base64 } from './sha256.ts'

// A comparison of two versions of a diagram as one self-contained page, for someone without the app:
// what the compare window shows, without its reverts. The drawing is the shared SVG renderer's with
// the window's marks; the words are the shared review's (ADR 0138). Like the HTML export, the page
// has one script, allowed by its hash, and makes no request. Pure.

export interface CompareHtmlOptions {
  theme: Theme
  // Icons by iconKey, of the merged diagram (`compared.classification.view`).
  icons: Map<string, IconAsset>
  // What is compared, for the title. The caller leaves folders out: the page gets shared.
  heading: string
  edgeStraightSegmentLength: number
  portalMark?: PortalMarkKind
  madeWith?: string
}

const HEX = /#[0-9a-fA-F]{6}\b/g

export function renderCompareHtml(compared: Compared, options: CompareHtmlOptions): string {
  const c = compared.classification
  const theme = options.theme
  const view = c.view

  // A changed line, with a chip beside each colour in it, drawn as this theme draws it.
  const lineHtml = (text: string): string =>
    escapeHtml(text).replace(
      HEX,
      (hex) =>
        `<span class="colour" style="background:${paintColor(hex, theme).color}"></span>${hex}`
    )

  const svg = renderDiagramSvg(view, {
    theme,
    paddingPx: 24,
    background: 'theme',
    edgeStraightSegmentLength: options.edgeStraightSegmentLength,
    icons: options.icons,
    title: options.heading,
    portalMark: options.portalMark,
    page: { highlights: [], search: new Map() },
    compare: {
      nodes: new Map([...c.nodes].map(([id, change]) => [id, change.status])),
      edges: new Map([...c.edges].map(([id, change]) => [id, change.status])),
      cosmeticNodes: c.restyledNodes,
      dimOpacity: DIM_OPACITY
    }
  })

  // The hover card of every element and connection, as the window has one for each.
  const matched = matchedKeys(compared.matches)
  const nodeLabels = new Map(view.nodes.map((n) => [n.id, n.data.label ?? '']))
  const endLabel = (id: string): string => (nodeLabels.get(id) ?? '').split('\n')[0] || id
  const subjects: HoverSubject[] = [
    ...view.nodes.map((n) => ({ kind: 'node' as const, id: n.id, label: n.data.label ?? '' })),
    ...view.edges.map((e) => ({
      kind: 'edge' as const,
      id: e.id,
      label: e.label ?? '',
      ends: [endLabel(e.source), endLabel(e.target)] as [string, string]
    }))
  ]
  const cards = subjects.map((subject) => {
    const card = describeHover(c, subject, matched)
    return `<template id="h-${escapeHtml(reviewKey(subject))}"><h2>${escapeHtml(card.title)}</h2><p>${card.status}</p>${card.lines.map((line) => `<p>${lineHtml(line)}</p>`).join('')}</template>`
  })

  // What a row frames on the drawing: the element, or a connection's two ends.
  const frame = (item: ReviewItem): string => {
    const ids = item.kind === 'node' ? [item.id] : [item.source, item.target]
    return escapeHtml(JSON.stringify(ids.map((id) => `node:${id}`)))
  }
  const target = (item: ReviewItem, inner: string): string =>
    `<button type="button" class="target" data-frame="${frame(item)}" title="${STATUS_LABEL[item.change.status]}">${inner}</button>`
  const row = (item: ReviewItem): string => {
    const connections = item.connections ?? []
    const head = `<span class="head"><span class="dot"></span><span class="what">${kindName(item)}</span>${item.change.security ? '<span class="security">security</span>' : ''}<span class="label">${escapeHtml(item.label)}</span></span>`
    const lines = `<span class="lines">${changeLines(item)
      .map((line) => `<span>${lineHtml(line)}</span>`)
      .join('')}</span>`
    const under =
      connections.length === 0
        ? ''
        : `<details><summary>${withItNote(item)}</summary><ul>${connections
            .map(
              (connection) =>
                `<li data-key="${escapeHtml(reviewKey(connection))}">${target(connection, escapeHtml(connection.label))}</li>`
            )
            .join('')}</ul></details>`
    return `<li class="row cmp-row-${item.change.status}" data-key="${escapeHtml(reviewKey(item))}"><div class="line"><input type="checkbox" aria-label="Reviewed: ${escapeHtml(item.label)}" title="Mark as reviewed (Space on the selected change)">${target(item, head + lines)}</div>${under}</li>`
  }

  const everything = flattenReview(c.review)
  const elements = everything.filter((i) => i.kind === 'node').length
  const list =
    c.review.length === 0
      ? '<p class="empty">No element or connection changed.</p>'
      : `<div class="progress" role="status"><span><span id="done">0</span> of ${c.review.length} reviewed</span><progress id="progress" max="${c.review.length}" value="0"></progress></div><ul class="rows">${c.review.map(row).join('')}</ul>`

  const legend = STATUS_ORDER.map(
    (status) =>
      `<span class="item"><span class="key cmp-row-${status}"></span>${STATUS_LABEL[status]} (${describeCount(c.counts[status])})</span>`
  ).join('')

  const { matches } = compared
  const churn = matches
    ? `<div class="churn matched">Matched ${matches.nodes.size} elements and ${matches.edges.size} connections by name and place. This is a guess: check the ones marked as matched.${matches.fuzzySkipped ? ' The diagram is large, so the similarity pass was cut short and only closer matches were paired.' : ''}</div>`
    : compared.churnSuspected
      ? `<div class="churn"><strong>Many elements look replaced, not edited.</strong> ${compared.churnTwins} of ${compared.churnRemoved} removed elements have an added element with the same name and type, so the ids probably changed. Make the page again with matching on to pair them.</div>`
      : ''
  const notices = diagramLevelNotices(c)
  const level =
    notices.length === 0
      ? ''
      : `<div class="level"><strong>Diagram-level changes</strong>${notices.map((text) => `<span>${lineHtml(text)}</span>`).join('')}</div>`

  const variables = STATUS_ORDER.map(
    (status) => `.chd-cmp-${status}, .cmp-row-${status} { --cmp: ${STATUS_COLOR[status]}; }`
  ).join('\n')
  const hash = sha256Base64(COMPARE_SCRIPT)
  const heading = escapeHtml(options.heading)
  const policy = `default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; script-src 'sha256-${hash}'`

  return `<!doctype html>
<html lang="en" data-theme="${theme}">
<head>
<meta charset="utf-8">
${HTML_MARK_TAG}
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<title>${heading}</title>
<style>${PAGE_STYLE}${COMPARE_STYLE}${variables}
.brush { background: ${COSMETIC_COLOR}; }
</style>
</head>
<body>
<header><div class="crumbs">${heading}</div><label class="tool"><input type="checkbox" id="show-list" checked> Changes list</label><label class="tool"><input type="checkbox" id="show-brush" checked> <span class="brush" aria-hidden="true"></span> Mark cosmetic look changes (${c.restyledNodes.size})</label><button class="tool" id="fit" type="button">Fit</button></header>
<div class="legend" role="group" aria-label="Legend">${legend}<span class="item"><span class="key dimmed"></span>Unchanged or only moved</span></div>
${churn}${level}
<main>
<div id="stage" class="anim" aria-label="Diagram">${svg}</div>
<aside class="list" aria-label="Changes"><div class="list-head"><div><strong>Changes</strong><span class="muted">${describeCount({ nodes: elements, edges: everything.length - elements })}</span></div><button class="tool" type="button" id="previous" title="Previous change (P or ↑)" aria-label="Previous change">↑</button><button class="tool" type="button" id="next" title="Next change (N or ↓)" aria-label="Next change">↓</button></div>${list}</aside>
</main>
<div id="tip" hidden></div>
<footer><span>${escapeHtml(options.madeWith ?? '')}</span><span>Read-only page. It makes no network requests.</span></footer>
${cards.join('\n')}
<script>${COMPARE_SCRIPT}</script>
</body>
</html>
`
}
