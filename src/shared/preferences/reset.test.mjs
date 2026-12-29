// Run with `npm test` (Node's built-in runner; TypeScript is type-stripped).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_PREFERENCES, normalizePreferences } from './preferences.ts'
import { resetPreferencesPatch } from './reset.ts'

const changed = normalizePreferences({
  minZoom: 0.5,
  showMinimap: false,
  canvasBackgroundColor: '#112233',
  defaultFontFamily: 'serif',
  aiFeaturesEnabled: false,
  starredDiagrams: ['/a.chd'],
  recentDiagrams: ['/a.chd', '/b.chd'],
  recentDiagramsLimit: 30,
  stylePalettes: [{ id: 'mine', name: 'Mine', colors: [], fonts: ['serif'] }],
  activeStylePaletteId: 'mine',
  defaultStyles: { entity: { fill: '#000000' } },
  metamodelsFolder: '/models'
})

// As the settings file holds it: written, read back and filled in.
const reset = normalizePreferences(
  JSON.parse(JSON.stringify({ ...changed, ...resetPreferencesPatch() }))
)

test('a reset puts the switches and sizes back, the ones absent by default too', () => {
  assert.equal(reset.minZoom, DEFAULT_PREFERENCES.minZoom)
  assert.equal(reset.showMinimap, true)
  assert.equal(reset.canvasBackgroundColor, undefined)
  assert.equal(reset.defaultFontFamily, undefined)
})

test('a reset keeps what the person made, and leaves AI off for who switched it off', () => {
  for (const key of [
    'aiFeaturesEnabled',
    'starredDiagrams',
    'recentDiagrams',
    'recentDiagramsLimit',
    'stylePalettes',
    'activeStylePaletteId',
    'defaultStyles',
    'metamodelsFolder'
  ]) {
    assert.deepEqual(reset[key], changed[key], key)
  }
})
