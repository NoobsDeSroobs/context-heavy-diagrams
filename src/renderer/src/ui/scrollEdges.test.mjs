import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')

const stylesheets = () =>
  readdirSync(ROOT, { recursive: true })
    .filter((name) => name.endsWith('.css'))
    .map((name) => join(ROOT, name))

// Innermost `selector { body }` pairs, comments removed.
const rules = (file) =>
  [
    ...readFileSync(file, 'utf-8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(/([^{}]+)\{([^{}]*)\}/g)
  ].map(([, selector, body]) => ({
    selectors: selector
      .split(/[,;]/)
      .map((part) => part.trim().replace(/\s+/g, ' '))
      .filter(Boolean),
    body
  }))

// The packs window fills its window, so what shows through is the same colour.
test('nothing that fades has a box of its own, which would fade with it', () => {
  const faded = new Set(
    rules(join(ROOT, 'ui/scroll-edges.css'))
      .filter(({ body }) => body.includes('mask-image'))
      .flatMap(({ selectors }) => selectors)
  )
  faded.delete('.packs-window')
  const boxed = stylesheets()
    .flatMap((file) => rules(file))
    .filter(({ body }) =>
      /(^|;)\s*(background|border(-top|-bottom)?)\s*:(?!\s*(none|transparent))/.test(body.trim())
    )
    .flatMap(({ selectors }) => selectors)
    .filter((selector) => faded.has(selector))
  assert.deepEqual(boxed, [])
})

test('everything that scrolls fades at the edge, or keeps its scroll bar', () => {
  const covered = new Set(
    rules(join(ROOT, 'ui/scroll-edges.css'))
      .filter(({ body }) => /mask-image|scrollbar-width:\s*auto/.test(body))
      .flatMap(({ selectors }) => selectors)
  )
  const missed = stylesheets()
    .flatMap((file) => rules(file))
    .filter(({ body }) => /overflow(-x|-y)?:\s*(auto|scroll)/.test(body))
    .flatMap(({ selectors }) => selectors)
    .filter((selector) => !covered.has(selector))
  assert.deepEqual(missed, [])
})
