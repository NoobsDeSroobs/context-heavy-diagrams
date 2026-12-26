// Run with `npm test`. The still picture of a comparison: the compare window's marks and words.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compareDiagrams } from '../compare/report.ts'
import { STATUS_COLOR } from '../compare/marks.ts'
import { renderCompareSvg } from './compareSvg.ts'
import { hasExportMark } from './exportMark.ts'

const node = (id, label, x = 0, extra = {}) => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  data: { label },
  ...extra
})
const diagram = (nodes, edges = [], extra = {}) => ({ version: 1, nodes, edges, ...extra })

const older = diagram(
  [node('a', 'Billing', 0, { style: { fill: '#112233' } }), node('gone', 'Shipping', 600)],
  [{ id: 'e1', type: 'labeled', source: 'a', target: 'gone', label: 'calls' }]
)
const newer = diagram([
  node('a', 'Billing', 0, { style: { fill: '#aa3311' } }),
  node('new', 'Returns <EU> & "co"\u0001', 300)
])

const picture = (from = older, to = newer, { theme = 'dark', ...options } = {}) =>
  renderCompareSvg(compareDiagrams(from, to, { olderName: 'old', newerName: 'new', ...options }), {
    theme,
    icons: new Map(),
    heading: 'shop.chd against main',
    edgeStraightSegmentLength: 8
  })

// The words of the picture, line by line.
const words = (svg) => [...svg.matchAll(/<text [^>]*>(.*?)<\/text>/g)].map((m) => m[1])

test('the drawing is marked as the compare window marks it, with the list beside it', () => {
  const svg = picture()
  assert.match(svg, /data-id="new"/)
  assert.match(svg, /class="[^"]*chd-cmp-added[^"]*" data-id="new"/)
  assert.match(svg, /class="[^"]*chd-cmp-removed[^"]*" data-id="gone"/)
  const text = words(svg)
  for (const expected of [
    'shop.chd against main',
    'Added (1 element)',
    'Removed (1 element, 1 connection)',
    'Unchanged or only moved',
    'Changes',
    'Shipping',
    '1 connection removed with it'
  ]) {
    assert.ok(text.includes(expected), `${expected} in ${text.join(' | ')}`)
  }
})

test('a changed colour has a chip in it, in the theme of the picture', () => {
  for (const theme of ['dark', 'light']) {
    const line = words(picture(older, newer, { theme })).find((t) => t.startsWith('fill:'))
    assert.match(line, /<tspan fill="#[0-9a-f]{6}"[^>]*>■<\/tspan>\u00a0#112233/i, theme)
    assert.match(line, /■<\/tspan>\u00a0#aa3311/, theme)
  }
})

test('labels are escaped, and it is a whole SVG with the export mark', () => {
  const svg = picture()
  assert.ok(svg.includes('Returns &lt;EU&gt; &amp; &quot;co&quot;'))
  assert.ok(!svg.includes('\u0001'))
  assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>\n'))
  assert.ok(hasExportMark('svg', Buffer.from(svg)))
  assert.equal(picture(), svg, 'the same comparison gives the same bytes')
})

test('what the drawing cannot show is said above it', () => {
  const svg = picture(older, { ...older, edgeLabelBackground: { following: 'none' } })
  const text = words(svg)
  assert.ok(text.includes('Diagram-level changes'), text.join(' | '))
  assert.ok(
    text.some((t) => t.startsWith('Following label background')),
    text.join(' | ')
  )
  assert.ok(text.includes('No element or connection changed.'))
  assert.ok(!svg.includes(`<circle cx="18"`), 'no rows')
  assert.ok(svg.includes(STATUS_COLOR.links))
})

test('a matched element says so in its row, since a picture has no hover', () => {
  const from = diagram([node('a', 'Billing')])
  const to = diagram([node('b', 'Billing (EU)')])
  const matched = words(picture(from, to, { match: true }))
  assert.ok(matched.includes('matched by name and place (a guess)'), matched.join(' | '))
  assert.ok(matched.some((t) => t.startsWith('Matched 1 elements')))
})

// Forty elements relabelled, more rows with their lines than fit beside a low drawing.
const crowd = (suffix) =>
  diagram(
    Array.from({ length: 40 }, (_, i) =>
      node(`n${i}`, `Service ${i}${suffix}`, (i % 8) * 200, {
        position: { x: (i % 8) * 200, y: Math.floor(i / 8) * 120 }
      })
    )
  )

test('every change is named, though its lines do not all fit beside the drawing', () => {
  const text = words(picture(crowd(''), crowd(' (new)')))
  for (let i = 0; i < 40; i++) assert.ok(text.includes(`Service ${i} (new)`), `Service ${i}`)
  const changes = text.filter((t) => t.startsWith('label: '))
  assert.ok(changes.length < 40, `${changes.length} change lines`)
})

test('the list takes no more height than the drawing while the names fit', () => {
  const height = (svg) => Number(svg.match(/ height="(\d+)"/)[1])
  const few = crowd('').nodes.slice(0, 16)
  const renamed = few.map((n) => ({ ...n, data: { label: `${n.data.label} (new)` } }))
  const same = picture(diagram(few), diagram(few))
  const changed = picture(diagram(few), diagram(renamed))
  // A 600 px list at least, under the same heading and legend.
  assert.ok(height(changed) <= Math.max(height(same), 600 + 130), `${height(changed)}`)
})

test('a long value change is two lines, so that the new value is not cut away', () => {
  const long = 'Exports and differences as pictures of the diagram, drawn as'
  const text = words(
    picture(diagram([node('a', `${long} pages`)]), diagram([node('a', `${long} images`)]))
  )
  assert.ok(
    text.some((t) => t.startsWith('label: &quot;…') && t.includes('pages')),
    text.join(' | ')
  )
  assert.ok(
    text.some((t) => t.startsWith('→ &quot;…') && t.includes('images')),
    text.join(' | ')
  )
})
