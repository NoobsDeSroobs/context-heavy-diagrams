// An export is a processor: it changes nothing it is given, and the same input gives the same output.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseDiagram } from '../diagram/index.ts'
import { renderDiagramSvg, DEFAULT_SVG_EXPORT_OPTIONS } from './renderDiagram.ts'
import { renderDiagramDrawio } from './drawio.ts'
import { renderDiagramHtml } from './html.ts'

const examples = join(import.meta.dirname, '..', '..', '..', 'examples')

const freeze = (value) => {
  if (value === null || typeof value !== 'object' || value instanceof Map) return value
  Object.values(value).forEach(freeze)
  return Object.freeze(value)
}

const renderers = {
  svg: (diagram) =>
    renderDiagramSvg(diagram, { ...DEFAULT_SVG_EXPORT_OPTIONS, icons: new Map(), crossings: true }),
  drawio: (diagram) => renderDiagramDrawio(diagram, { theme: 'dark', icons: new Map() }).xml,
  html: (diagram) =>
    renderDiagramHtml(diagram, {
      theme: 'dark',
      icons: new Map(),
      notes: new Map(),
      edgeStraightSegmentLength: 20,
      title: 'test'
    })
}

const file = join(examples, 'features', 'features.chd')

for (const [name, render] of Object.entries(renderers)) {
  test(`the ${name} export changes nothing it is given`, () => {
    const diagram = freeze(parseDiagram(readFileSync(file, 'utf-8')))
    assert.equal(render(diagram), render(diagram))
  })
}
