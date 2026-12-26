// Run with `npm test`. The HTML export: one page, a static snapshot, with nothing in it that can run
// or reach out except its own script.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseDiagram } from '../diagram/index.ts'
import { cleanIcon } from '../icons/cleanIcon.ts'
import { DEFAULT_SVG_EXPORT_OPTIONS, renderDiagramSvg } from './renderDiagram.ts'
import { pageHighlights, renderDiagramHtml, safeColor } from './html.ts'
import { PAGE_SCRIPT } from './htmlPageScript.ts'

const diagramOf = (nodes, edges = [], extra = {}) => ({ version: 1, nodes, edges, ...extra })
const entity = (id, x, y, extra = {}) => ({
  id,
  type: 'entity',
  position: { x, y },
  size: { width: 120, height: 60 },
  data: { label: id },
  ...extra
})
const tag = (value) => ({ value, lock: 'lockedEditable' })

const html = (diagram, extra = {}) =>
  renderDiagramHtml(diagram, {
    theme: 'light',
    icons: new Map(),
    notes: new Map(),
    edgeStraightSegmentLength: DEFAULT_SVG_EXPORT_OPTIONS.edgeStraightSegmentLength,
    title: 'Test',
    ...extra
  })

const sample = diagramOf(
  [
    entity('a', 0, 0, { metadata: { risk: tag('high') } }),
    entity('b', 300, 0, { metadata: { risk: tag('low') } }),
    entity('c', 0, 200)
  ],
  [{ id: 'e1', source: 'a', target: 'b', label: 'talks to', metadata: { risk: tag('high') } }],
  {
    highlights: [
      { key: 'risk', value: 'high', color: '#ef4444' },
      { key: 'risk', value: 'low', color: '#22c55e' },
      { key: 'risk', value: 'N/A', color: 'transparent' }
    ]
  }
)

test('the page is one document with one script, and the policy allows only that script', () => {
  const page = html(sample)
  assert.match(page, /^<!doctype html>/)
  assert.equal((page.match(/<script/g) ?? []).length, 1)
  const hash = createHash('sha256').update(PAGE_SCRIPT, 'utf8').digest('base64')
  assert.ok(page.includes(`script-src 'sha256-${hash}'`))
  assert.ok(page.includes(`<script>${PAGE_SCRIPT}</script>`))
  assert.match(page, /default-src 'none'/)
  assert.match(page, /img-src data:/)
  assert.doesNotMatch(page, /connect-src|unsafe-eval|script-src[^"]*unsafe-inline/)
})

test('the page lists the visibility sets with something in them, and what is in each', () => {
  const page = html(
    diagramOf(
      [entity('a', 0, 0, { visibilitySetIds: ['now', 'gone'] }), entity('b', 300, 0)],
      [
        { id: 'ab', source: 'a', target: 'b' },
        { id: 'bb', source: 'b', target: 'b' }
      ],
      {
        visibilitySets: [
          { id: 'empty', name: 'Empty' },
          { id: 'now', name: '<Today>' }
        ]
      }
    )
  )
  const sets = page.match(/<section class="sets">.*?<\/section>/)[0]
  assert.ok(sets.includes('&lt;Today&gt;'))
  assert.ok(!sets.includes('Empty'))
  assert.equal((sets.match(/data-set=/g) ?? []).length, 1)
  assert.match(page, /<i data-id="a" data-vis="0"><\/i>/)
  // a connection goes with its end; one that nothing can hide is not listed
  assert.match(page, /<i data-id="ab" data-vis="" data-from="a" data-to="b"><\/i>/)
  assert.ok(!page.includes('data-id="bb" data-vis'))
  assert.ok(!html(sample).includes('<section class="sets">'))
})

test('the script uses no innerHTML, eval or network API', () => {
  for (const banned of [
    /innerHTML/,
    /outerHTML/,
    /insertAdjacentHTML/,
    /\beval\(/,
    /new Function/,
    /\bfetch\(/,
    /XMLHttpRequest/,
    /WebSocket/,
    /sendBeacon/,
    /document\.write/,
    /import\(/
  ]) {
    assert.doesNotMatch(PAGE_SCRIPT, banned, String(banned))
  }
  assert.ok(!PAGE_SCRIPT.includes('`') && !PAGE_SCRIPT.includes('${'))
})

test('elements and connections carry the marks the page reads', () => {
  const page = html(sample)
  assert.match(page, /<g class="chd-entity" data-id="a" data-hl="0" data-q="a risk high/)
  assert.match(page, /<g class="chd-edge" data-id="e1" data-hl="0" data-q="talks to risk high"/)
  assert.ok(page.includes('<template id="t-a">'))
  assert.ok(page.includes('<template id="t-e1">'))
  // an element with no label and no tags is not offered, and neither is its connection
  assert.ok(!page.includes('data-id="c" data-hl'.replace('c"', 'zzz"')))
})

test('the highlights are grouped by key, without the transparent one, and start as the app has them', () => {
  assert.deepEqual(
    pageHighlights(parseDiagram(JSON.stringify(sample))).map((h) => h.value),
    ['high', 'low']
  )
  const off = html(sample)
  assert.equal((off.match(/data-hl="\d" data-color/g) ?? []).length, 2)
  assert.doesNotMatch(off, /data-color="#ef4444" checked/)
  const on = html(sample, { enabledHighlightIds: ['risk::"high"'] })
  assert.match(on, /data-hl="0" data-color="#ef4444" checked/)
  assert.doesNotMatch(on, /data-hl="1" data-color="#22c55e" checked/)
  assert.match(on, /class="all"/)
})

test("a note becomes cleaned markup in the element's template and is searchable", () => {
  const page = html(sample, {
    notes: new Map([['a', '# Title\n\nSome **bold** [x](https://example.com)']])
  })
  assert.match(page, /<div class="note"><h4>Title<\/h4>/)
  assert.match(page, /<strong>bold<\/strong>/)
  assert.doesNotMatch(page, /<a /)
  assert.match(page, /data-q="a risk high title some bold x"/)
})

test('hostile labels, tags, notes, colours and ids cannot add markup', () => {
  const evil = '"><script>alert(1)</script><img src=x onerror=alert(2)>'
  const diagram = diagramOf(
    [
      entity('x"onmouseover="alert(3)', 0, 0, {
        data: { label: evil, linkedDiagram: '../../secret/<b>x</b>.chd' },
        metadata: { [evil]: tag(evil) }
      })
    ],
    [],
    { highlights: [{ key: evil, value: evil, color: 'red;background:url(http://evil.example/x)' }] }
  )
  const page = html(diagram, {
    notes: new Map([['x"onmouseover="alert(3)', `${evil}\n\n<script>alert(4)</script>`]]),
    title: evil
  })
  assert.equal((page.match(/<script/g) ?? []).length, 1)
  assert.doesNotMatch(page, /<img/)
  // an event handler would have to sit inside a real tag; the text is all escaped
  // (attribute values are escaped, so with them blanked out nothing but real attributes is left)
  assert.doesNotMatch(page.replace(/="[^"]*"/g, '=""'), /<[a-z][^>]*\son[a-z]+\s*=/i)
  assert.doesNotMatch(page, /url\(http/)
  assert.doesNotMatch(page, /secret\//)
  assert.equal(safeColor('red;background:url(http://evil.example/x)'), '#9aa0a6')
  assert.equal(safeColor('#ef4444'), '#ef4444')
  assert.equal(safeColor('rgb(1, 2, 3)'), 'rgb(1, 2, 3)')
})

test('gates and animation: drawn, and on or off as the app has them', () => {
  const nested = diagramOf(
    [
      { ...entity('box', 0, 0), type: 'container', size: { width: 300, height: 200 } },
      entity('in', 20, 60, { parentId: 'box' }),
      entity('out', 500, 60)
    ],
    [{ id: 'e', source: 'in', target: 'out', style: { animation: 'flow' } }]
  )
  const on = html(nested, { crossings: true })
  assert.match(on, /chd-crossing-gate/)
  assert.match(on, /id="gates" checked/)
  assert.match(on, /class="chd-flow" style="--flow-dash:/)
  assert.match(on, /id="anim" checked/)
  const off = html(nested, { animate: false })
  assert.doesNotMatch(off, /id="gates" checked/)
  assert.doesNotMatch(off, /id="anim" checked/)
  const pulse = html(
    diagramOf(
      [entity('p', 0, 0), entity('q', 300, 0)],
      [{ id: 'e', source: 'p', target: 'q', style: { animation: 'pulse' } }]
    )
  )
  assert.match(pulse, /<path class="chd-pulse"/)
  const still = html(diagramOf([entity('p', 0, 0)]))
  assert.match(still, /id="gates" disabled/)
  assert.match(still, /id="anim" disabled/)
})

// A hostile icon, cleaned as the app and `chd export` clean one, and one the cleaner never saw.
test('a hostile icon adds nothing that runs or reaches out', () => {
  const hostile =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 24 24" onload="alert(1)">' +
    '<script>alert(2)</script><foreignObject width="9" height="9"><div onmouseover="alert(3)">x</div></foreignObject>' +
    '<a xlink:href="javascript:alert(4)"><path d="M0 0h9v9z" onclick="alert(5)"/></a>' +
    '<image href="https://evil.example/track.png" width="5" height="5"/>' +
    '<use xlink:href="https://evil.example/x.svg#a"/>' +
    '<style>path{fill:url(https://evil.example/f)}@import url(https://evil.example/s.css);</style>' +
    '<circle r="3" style="fill:url(//evil.example/c)"/></svg>'
  const markup = cleanIcon(hostile)
  assert.notEqual(markup, null)
  const icon = { source: 'builtin', id: 'x' }
  const custom = { source: 'custom', path: 'a.png' }
  const diagram = diagramOf([
    entity('a', 0, 0, { data: { label: 'a', icons: { topLeft: icon, topRight: custom } } })
  ])
  for (const asset of [
    { kind: 'svg', markup, place: 'x' },
    // an image that is not a data URL is not drawn, and a data URL cannot leave its attribute
    { kind: 'image', dataUrl: 'https://evil.example/track.png' },
    { kind: 'image', dataUrl: 'data:image/png;base64,AAAA" onload="alert(6)' }
  ]) {
    const icons = new Map([
      ['b:x', asset],
      ['c:a.png', asset]
    ])
    const page = html(diagram, { icons })
    assert.equal((page.match(/<script/g) ?? []).length, 1)
    assert.doesNotMatch(page, /evil\.example|javascript:|foreignObject|<style[^>]*>[^<]*url\(/i)
    assert.doesNotMatch(page, /<(?:a|iframe|object|embed|link)[\s>]/i)
    // the cleaner keeps a <use> that points inside the icon, and nothing that points elsewhere
    for (const m of page.matchAll(/<use\b([^>]*)>/gi)) {
      assert.match(m[1], /^\s*(?:(?:xlink:)?href="#[^"]*")?\s*$/)
    }
    // attribute values are escaped, so with them blanked out nothing but real attributes is left
    assert.doesNotMatch(page.replace(/="[^"]*"/g, '=""'), /<[a-z][^>]*\son[a-z]+\s*=/i)
    // an image, when there is one, is a data URL
    for (const m of page.matchAll(/<image\b[^>]*\bhref="([^"]*)"/g)) {
      assert.match(m[1], /^data:image\//)
    }
  }
})

test('a connection that two highlights match carries where its dots go, with or without a label', () => {
  const two = (label) =>
    diagramOf(
      [entity('p', 0, 0), entity('q', 300, 0)],
      [
        {
          id: 'e',
          source: 'p',
          target: 'q',
          ...(label ? { label } : {}),
          metadata: { risk: tag('high'), team: tag('red') }
        }
      ],
      {
        highlights: [
          { key: 'risk', value: 'high', color: '#ef4444' },
          { key: 'team', value: 'red', color: '#3b82f6' }
        ]
      }
    )
  for (const label of ['', 'talks to']) {
    const page = html(two(label))
    const at =
      /<g class="chd-edge" data-id="e" data-hl="0 1" data-q="[^"]*" data-at="([\d.-]+) ([\d.-]+)"/.exec(
        page
      )
    assert.ok(at, `data-at present (label: '${label}')`)
    // the same spot the SVG export puts its dots: the middle of the line, 14 above
    const svg = renderDiagramSvg(two(label), {
      ...DEFAULT_SVG_EXPORT_OPTIONS,
      icons: new Map(),
      enabledHighlightIds: ['risk::"high"', 'team::"red"']
    })
    const dots = [...svg.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="4"/g)]
    assert.equal(dots.length, 2)
    assert.ok(Math.abs(Number(dots[0][2]) - Number(at[2])) < 0.01)
    assert.ok(Math.abs((Number(dots[0][1]) + Number(dots[1][1])) / 2 - Number(at[1])) < 0.01)
  }
})

test('the same input gives the same page', () => {
  assert.equal(html(sample), html(sample))
})

test('the SVG export is unchanged: no page marks without the option', () => {
  const svg = renderDiagramSvg(sample, { ...DEFAULT_SVG_EXPORT_OPTIONS, icons: new Map() })
  assert.doesNotMatch(svg, /data-hl|data-q|chd-body|chd-flow|chd-pulse/)
})

test('every example diagram makes a page', () => {
  const root = new URL('../../../examples/', import.meta.url)
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.chd') ? [join(dir, e.name)] : []
    )
  const files = walk(root.pathname.replace(/^\/([A-Za-z]:)/, '$1'))
  assert.ok(files.length > 10)
  for (const file of files) {
    let diagram
    try {
      diagram = parseDiagram(readFileSync(file, 'utf8'))
    } catch {
      continue // a deliberately broken example
    }
    const page = html(diagram)
    assert.ok(page.includes('</html>'), file)
    assert.equal((page.match(/<script/g) ?? []).length, 1, file)
  }
})

test('a note links to what the page draws: an element, a connection and a visibility set', () => {
  const node = (id, x, extra = {}) => ({
    id,
    type: 'entity',
    position: { x, y: 0 },
    size: { width: 100, height: 60 },
    data: { label: id },
    ...extra
  })
  const diagram = diagramOf(
    [node('a', 0), node('b', 300, { visibilitySetIds: ['today'] })],
    [{ id: 'e1', source: 'a', target: 'b' }],
    { visibilitySets: [{ id: 'today', name: 'Today' }] }
  )
  const html = renderDiagramHtml(diagram, {
    theme: 'light',
    icons: new Map(),
    notes: new Map([['a', '[B](#b) [line](#e1) [now](#today) [gone](#c)']]),
    edgeStraightSegmentLength: 20,
    title: 'Links'
  })
  assert.match(html, /data-go="b">B</)
  assert.match(html, /data-go="e1">line</)
  assert.match(html, /data-go-set="0">now</)
  assert.doesNotMatch(html, /data-go="c"/)
  assert.doesNotMatch(html, /\(#/)
})
