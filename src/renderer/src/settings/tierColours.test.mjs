import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

// The two tabs of the settings panel are told apart by lightness as well as hue, so they stay
// apart in greyscale and for people who cannot tell the hues apart. This reads the colours out of
// base.css, so a change to them is checked.
const css = readFileSync(new URL('../assets/base.css', import.meta.url), 'utf8')

const lin = (c) => {
  const x = c / 255
  return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
}
const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
}
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

// The values of each block that sets the tier tokens: dark, the light media query, [data-theme=light].
const blocks = [...css.matchAll(/--tier-diagram:\s*(#\w+);[\s\S]*?--tier-preferences:\s*(#\w+);/g)]
const backgrounds = { dark: '#222222', light: '#f8f8f8' }

test('the tier colours are set for the dark theme and, twice, for the light one', () => {
  assert.equal(blocks.length, 3)
})

for (const [index, name] of ['dark', 'light', 'light'].entries()) {
  test(`${name} theme (block ${index + 1}): the tabs differ in lightness and both stand out`, () => {
    const [, diagram, preferences] = blocks[index]
    const background = backgrounds[name]
    assert.ok(contrast(diagram, preferences) >= 3, 'the two tiers differ by at least 3:1')
    assert.ok(contrast(diagram, background) >= 3, 'the diagram colour holds against the panel')
    assert.ok(
      contrast(preferences, background) >= 3,
      'the preferences colour holds against the panel'
    )
  })
}

test('text on a tab count has contrast against its tier colour', () => {
  const tokens = (theme) => {
    const text = css.slice(theme.start, theme.end)
    return {
      diagram: text.match(/--tier-diagram:\s*(#\w+)/)[1],
      diagramOn: text.match(/--tier-diagram-on:\s*(#\w+)/)[1],
      preferences: text.match(/--tier-preferences:\s*(#\w+)/)[1],
      preferencesOn: text.match(/--tier-preferences-on:\s*(#\w+)/)[1]
    }
  }
  const starts = blocks.map((m) => m.index)
  for (const [i, start] of starts.entries()) {
    const t = tokens({ start, end: start + 400 })
    assert.ok(contrast(t.diagram, t.diagramOn) >= 4.5, `diagram badge, block ${i + 1}`)
    assert.ok(contrast(t.preferences, t.preferencesOn) >= 4.5, `preferences badge, block ${i + 1}`)
  }
})
