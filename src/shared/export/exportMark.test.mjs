// Run with `npm test`. The mark an export carries, so a later export can tell its own file from one
// a person wrote (ADR 0109), in each of the four formats.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDiagram } from '../diagram/index.ts'
import { DEFAULT_DRAWIO_EXPORT_OPTIONS, renderDiagramDrawio } from './drawio.ts'
import { addPngMark, hasExportMark, MADE_WITH } from './exportMark.ts'
import { DEFAULT_SVG_EXPORT_OPTIONS, renderDiagramSvg } from './renderDiagram.ts'
import { renderDiagramHtml } from './html.ts'

const diagram = parseDiagram(
  JSON.stringify({
    version: 1,
    nodes: [
      {
        id: 'a',
        type: 'entity',
        position: { x: 0, y: 0 },
        data: { label: 'A' },
        width: 100,
        height: 50
      }
    ],
    edges: []
  })
)
const bytes = (text) => new TextEncoder().encode(text)

// A 1 x 1 PNG, the smallest valid one.
const PNG_1X1 = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
    'base64'
  )
)

test('an SVG export carries the mark, and a hand-written SVG does not', () => {
  const svg = renderDiagramSvg(diagram, { ...DEFAULT_SVG_EXPORT_OPTIONS, theme: 'light' })
  assert.ok(hasExportMark('svg', bytes(svg)))
  assert.ok(!hasExportMark('svg', bytes('<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>')))
})

test('an HTML export carries the mark', () => {
  const html = renderDiagramHtml(diagram, {
    theme: 'light',
    icons: new Map(),
    notes: new Map(),
    enabledHighlightIds: [],
    edgeStraightSegmentLength: 8,
    title: 'd'
  })
  assert.ok(hasExportMark('html', bytes(html)))
  assert.ok(!hasExportMark('html', bytes('<!doctype html><title>mine</title>')))
})

test('a draw.io export carries the mark', () => {
  const { xml } = renderDiagramDrawio(diagram, { ...DEFAULT_DRAWIO_EXPORT_OPTIONS, theme: 'light' })
  assert.ok(hasExportMark('drawio', bytes(xml)))
  assert.ok(!hasExportMark('drawio', bytes('<mxfile host="app.diagrams.net"></mxfile>')))
})

test('a PNG gets a text chunk after its header, stays a valid PNG and is recognised', () => {
  assert.ok(!hasExportMark('png', PNG_1X1))
  const marked = addPngMark(PNG_1X1)
  assert.ok(marked.length > PNG_1X1.length)
  assert.ok(hasExportMark('png', marked))
  // The chunk sits between IHDR and the rest, which is untouched.
  assert.deepEqual(marked.subarray(0, 33), PNG_1X1.subarray(0, 33))
  assert.deepEqual(marked.subarray(marked.length - (PNG_1X1.length - 33)), PNG_1X1.subarray(33))
  assert.ok(Buffer.from(marked).includes(Buffer.from(`Software\0${MADE_WITH}`)))
})

test('the mark of one format is not taken for another, and bytes that are not a PNG are left alone', () => {
  const svg = bytes(renderDiagramSvg(diagram, { ...DEFAULT_SVG_EXPORT_OPTIONS, theme: 'light' }))
  assert.ok(!hasExportMark('html', svg))
  assert.ok(!hasExportMark('png', svg))
  const notPng = bytes('hello')
  assert.equal(addPngMark(notPng), notPng)
})
