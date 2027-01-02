// Run with `npm test`. The screen is styled by CSS and the exports are drawn from shared/drawing;
// where both state a value, these hold them together (ADR 0201).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_FONT_FAMILY, PAGE_TOKENS } from './appearance.ts'
import {
  BEHAVIOUR_RADIUS,
  EDGE_LABEL,
  ELEMENT_PADDING_X,
  ELEMENT_RADIUS,
  ICON_INSET,
  ICON_SIZE,
  LEGEND_BOX
} from './metrics.ts'

const renderer = join(import.meta.dirname, '..', '..', 'renderer', 'src')
const css = (...path) => readFileSync(join(renderer, ...path), 'utf-8').replace(/\r\n/g, '\n')

const nodes = css('nodes', 'nodes.css')
const edges = css('edges', 'edges.css')
const legend = css('legend', 'legend-panel.css')
const base = css('assets', 'base.css')

// The declarations of the first rule written for exactly this selector.
const rule = (sheet, selector) => {
  const found = sheet.match(new RegExp(`(?:^|\\n)${selector.replace(/\./g, '\\.')} \\{([^}]*)\\}`))
  assert.ok(found, `no rule for ${selector}`)
  return found[1]
}
const value = (sheet, selector, property) => {
  const found = rule(sheet, selector).match(new RegExp(`(?:^|\\n)\\s*${property}:\\s*([^;]+);`))
  assert.ok(found, `${selector} sets no ${property}`)
  return found[1].trim()
}

test('the corners of elements, behaviours, edge labels and the legend', () => {
  assert.equal(value(nodes, '.entity-node', 'border-radius'), `${ELEMENT_RADIUS}px`)
  assert.equal(value(nodes, '.container-node', 'border-radius'), `${ELEMENT_RADIUS}px`)
  assert.equal(value(nodes, '.stencil-node--arrow', 'border-radius'), `${BEHAVIOUR_RADIUS}px`)
  assert.equal(value(nodes, '.stencil-node--square', 'border-radius'), `${BEHAVIOUR_RADIUS}px`)
  assert.equal(value(edges, '.edge-label-text', 'border-radius'), `${EDGE_LABEL.radius}px`)
  assert.equal(value(legend, '.legend-panel', 'border-radius'), `${LEGEND_BOX.radius}px`)
})

test('the padding of elements and edge labels', () => {
  const across = (padding) => padding.split(' ')[1]
  assert.equal(across(value(nodes, '.entity-node', 'padding')), `${ELEMENT_PADDING_X}px`)
  assert.equal(across(value(nodes, '.container-node', 'padding')), `${ELEMENT_PADDING_X}px`)
  assert.equal(
    value(edges, '.edge-label-text', 'padding'),
    `${EDGE_LABEL.paddingY}px ${EDGE_LABEL.paddingX}px`
  )
  assert.match(value(edges, '.edge-label-text', 'border'), new RegExp(`^${EDGE_LABEL.border}px `))
  assert.equal(value(edges, '.edge-label-text', 'min-width'), `${EDGE_LABEL.minTextWidth}px`)
})

test('the size and place of an icon on an element', () => {
  assert.equal(value(nodes, '.entity-node-icon', 'width'), `${ICON_SIZE}px`)
  assert.equal(value(nodes, '.entity-node-icon', 'height'), `${ICON_SIZE}px`)
  assert.equal(value(nodes, '.entity-node-icon-top-left', 'top'), `${ICON_INSET}px`)
  assert.equal(value(nodes, '.entity-node-icon-top-left', 'left'), `${ICON_INSET}px`)
})

// A custom property's value where it is given as a literal.
const token = (name) => {
  const found = base.match(new RegExp(`${name}:\\s*((?:#|rgba)[^;]+);`))
  assert.ok(found, `base.css has no ${name}`)
  return found[1].trim()
}
const paint = ({ color, opacity }) => {
  const channels = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16))
  return `rgba(${channels.join(', ')}, ${opacity})`
}

test('the page colours of both themes', () => {
  const { dark, light } = PAGE_TOKENS
  assert.equal(dark.background, token('--ev-c-black'))
  assert.equal(dark.soft, token('--ev-c-black-soft'))
  assert.equal(dark.border, token('--ev-c-gray-2'))
  assert.equal(paint(dark.text), token('--ev-c-text-1'))
  assert.equal(light.background, token('--ev-c-white'))
  assert.equal(light.soft, token('--ev-c-white-soft'))
  assert.equal(light.border, token('--ev-c-gray-2-light'))
  assert.equal(paint(light.text), token('--ev-c-text-1-light'))
})

test('the page font', () => {
  const families = (list) => list.split(',').map((name) => name.trim().replace(/['"]/g, ''))
  const stated = base.match(/font-family:\s*([^;]+);/)
  assert.ok(stated, 'base.css sets no font-family')
  assert.deepEqual(families(DEFAULT_FONT_FAMILY), families(stated[1]))
})
