// Run with `npm test`. The diff page: the compare window's marks and words in one page.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compareDiagrams } from '../compare/report.ts'
import { DIM_OPACITY, REMOVED_OPACITY, STATUS_COLOR } from '../compare/marks.ts'
import { renderCompareHtml } from './compareHtml.ts'
import { COMPARE_SCRIPT } from './compareHtmlScript.ts'
import { HTML_MARK_TAG } from './exportMark.ts'

const node = (id, label, x = 0, extra = {}) => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  data: { label },
  ...extra
})
const edge = (id, source, target, extra = {}) => ({
  id,
  type: 'labeled',
  source,
  target,
  ...extra
})
const diagram = (nodes, edges = []) => ({ version: 1, nodes, edges })

const older = diagram(
  [node('a', 'Billing'), node('b', 'Orders', 300), node('gone', 'Shipping', 600)],
  [edge('e1', 'a', 'b', { label: 'calls' }), edge('e2', 'b', 'gone')]
)
const newer = diagram(
  [node('a', 'Billing'), node('b', 'Orders <EU>', 300), node('new', 'Returns', 900)],
  [edge('e1', 'a', 'b', { label: 'calls', style: { stroke: '#ff0000' } })]
)

const page = (from = older, to = newer) =>
  renderCompareHtml(compareDiagrams(from, to, { olderName: 'old', newerName: 'new' }), {
    theme: 'dark',
    icons: new Map(),
    heading: 'shop.chd against main',
    edgeStraightSegmentLength: 8
  })

const groupOf = (html, id) => html.match(new RegExp(`<g class="([^"]*)" data-id="${id}"[^>]*>`))

test('each element and connection is marked by its status, and the rest dimmed', () => {
  const html = page()
  assert.match(groupOf(html, 'b')[1], /chd-cmp-content/)
  assert.match(groupOf(html, 'new')[1], /chd-cmp-added/)
  assert.match(groupOf(html, 'gone')[1], /chd-cmp-removed/)
  assert.match(groupOf(html, 'gone')[0], new RegExp(`opacity="${REMOVED_OPACITY}"`))
  assert.match(groupOf(html, 'a')[1], /chd-cmp-unchanged/)
  assert.match(groupOf(html, 'a')[0], new RegExp(`opacity="${DIM_OPACITY}"`))
  assert.match(groupOf(html, 'e1')[1], /chd-cmp-restyled/)
  assert.match(groupOf(html, 'e2')[1], /chd-cmp-removed/)
  assert.ok(html.includes('class="chd-cmp-glow"'), 'a restyled connection glows')
})

test('only a removed element has a dashed outline', () => {
  const html = page()
  const outlineOf = (id) =>
    html.slice(groupOf(html, id).index).match(/<rect class="chd-cmp-outline"[^>]*>/)[0]
  assert.match(outlineOf('gone'), /stroke-dasharray=/)
  assert.doesNotMatch(outlineOf('new'), /stroke-dasharray=/)
  assert.doesNotMatch(outlineOf('b'), /stroke-dasharray=/)
})

test('the list and the hover cards say what the compare window says, escaped', () => {
  const html = page()
  assert.ok(html.includes('data-key="node:b"'))
  assert.ok(html.includes('1 connection removed with it'))
  assert.ok(html.includes('<template id="h-node:b"><h2>Orders &lt;EU&gt;</h2>'))
  assert.ok(html.includes('Unchanged or only moved'))
  assert.ok(!html.includes('<EU>'))
  assert.match(html, /<span class="colour" style="background:#ff0000"><\/span>#ff0000/)
})

test('the page allows only its own script and carries the mark of an export', () => {
  const html = page()
  const hash = createHash('sha256').update(COMPARE_SCRIPT, 'utf8').digest('base64')
  assert.ok(html.includes(`script-src 'sha256-${hash}'`))
  assert.ok(html.includes(`<script>${COMPARE_SCRIPT}</script>`))
  assert.ok(html.includes(HTML_MARK_TAG))
  assert.doesNotMatch(
    COMPARE_SCRIPT,
    /fetch\(|XMLHttpRequest|innerHTML|eval\(|https?:\/\/(?!www\.w3)/
  )
  assert.ok(!COMPARE_SCRIPT.includes('`') && !COMPARE_SCRIPT.includes('${'))
})

test('a comparison with no change says so', () => {
  assert.ok(page(older, older).includes('No element or connection changed.'))
})

test('the marks have the compare window’s colours and strengths', () => {
  const css = readFileSync(
    join(import.meta.dirname, '..', '..', 'renderer', 'src', 'compare', 'compare.css'),
    'utf8'
  )
  for (const [status, color] of Object.entries(STATUS_COLOR)) {
    assert.ok(css.includes(`--cmp-${status}: ${color};`), status)
  }
  assert.match(css, new RegExp(`opacity: ${REMOVED_OPACITY};`))
  assert.match(css, /\.react-flow__node\.cmp\.cmp-removed \{\s*outline-style: dashed;/)
})
