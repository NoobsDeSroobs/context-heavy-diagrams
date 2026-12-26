// Run with `npm test`. A PNG is drawn in the bundled Inter, which is a little wider than the export's
// estimate of a label: the lines it wraps must still fit their box in that font.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { initWasm, Resvg } from '@resvg/resvg-wasm'
import { DEFAULT_SVG_EXPORT_OPTIONS, renderDiagramSvg } from './renderDiagram.ts'

const require = createRequire(import.meta.url)
await initWasm(readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm')))
const inter = readFileSync(new URL('../../../resources/fonts/Inter-Regular.ttf', import.meta.url))

const widthInInter = (line, size) => {
  const drawn = new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="100"><text y="60" font-family="Inter" font-size="${size}">${line}</text></svg>`,
    { font: { fontBuffers: [inter], loadSystemFonts: false, defaultFontFamily: 'Inter' } }
  )
  try {
    return drawn.getBBox().width
  } finally {
    drawn.free()
  }
}

// Prose from the Immich example, whose lines ran past a text element of this width.
const PROSE =
  'The components of the immich-server container: who calls whom inside it, and what it reaches outside. Drawn from Immich 3.4 (source 3.4.0-rc.0, release 3.4.2 of 2026-11-18, AGPL-3.0). A simplified picture of our own reading, not a specification. In the source a service can both answer requests and run jobs; they are grouped here by what they mostly do.'

test('wrapped prose fits its box in the font of a PNG', () => {
  for (const type of ['text', 'entity']) {
    for (const width of [1400, 700, 320]) {
      const node = {
        id: 't',
        type,
        position: { x: 0, y: 0 },
        size: { width, height: 600 },
        style: { fontSize: 18, textAlign: 'start' },
        data: { label: PROSE }
      }
      const svg = renderDiagramSvg(
        { version: 1, nodes: [node], edges: [] },
        { ...DEFAULT_SVG_EXPORT_OPTIONS, icons: new Map() }
      )
      const lines = [...svg.matchAll(/<tspan[^>]*>([^<]*)<\/tspan>/g)].map((m) => m[1])
      assert.ok(lines.length > 1, 'the text wraps')
      // The room inside the box: 8 px of padding on each side, and a border of at most 2.
      const room = width - 20
      for (const line of lines) {
        const real = widthInInter(line, 18)
        assert.ok(real <= room, `${type} ${width}: ${Math.round(real)} > ${room}: ${line}`)
      }
    }
  }
})

test('left-aligned text that wraps starts at the padding of its box', () => {
  const node = {
    id: 't',
    type: 'text',
    position: { x: 0, y: 0 },
    size: { width: 1400, height: 200 },
    style: { textAlign: 'start' },
    data: { label: PROSE }
  }
  const svg = renderDiagramSvg(
    { version: 1, nodes: [node], edges: [] },
    { ...DEFAULT_SVG_EXPORT_OPTIONS, paddingPx: 0, icons: new Map() }
  )
  assert.match(svg, /<tspan x="8" /)
})
