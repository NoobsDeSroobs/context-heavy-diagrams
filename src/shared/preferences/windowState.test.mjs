// Run with `npm test`. How a window opens: the size and state the last one was left in.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_WINDOW_SIZE,
  MIN_WINDOW_SIZE,
  normalizeWindowState,
  windowOpening
} from './windowState.ts'
import { DEFAULT_PREFERENCES, normalizePreferences } from './preferences.ts'

const screen = { width: 1920, height: 1040 }

test('with nothing saved a window opens maximized, at the default size when un-maximized', () => {
  assert.deepEqual(windowOpening(undefined, screen), { ...DEFAULT_WINDOW_SIZE, maximize: true })
})

test('a saved size is used as it is, and maximized as it was left', () => {
  assert.deepEqual(windowOpening({ width: 1200, height: 800, maximized: false }, screen), {
    width: 1200,
    height: 800,
    maximize: false
  })
  assert.equal(windowOpening({ width: 1200, height: 800, maximized: true }, screen).maximize, true)
})

test('a saved size larger than the screen is cut to the screen', () => {
  const opening = windowOpening({ width: 3840, height: 2160, maximized: false }, screen)
  assert.equal(opening.width, 1920)
  assert.equal(opening.height, 1040)
})

test('a saved size is never smaller than the minimum', () => {
  const opening = windowOpening({ width: 10, height: 10, maximized: false }, screen)
  assert.equal(opening.width, MIN_WINDOW_SIZE.width)
  assert.equal(opening.height, MIN_WINDOW_SIZE.height)
})

test('a small screen wins over a saved size but not over the minimum', () => {
  const opening = windowOpening(
    { width: 1200, height: 800, maximized: false },
    { width: 400, height: 300 }
  )
  assert.equal(opening.width, MIN_WINDOW_SIZE.width)
  assert.equal(opening.height, MIN_WINDOW_SIZE.height)
})

test('a stored state is read back, rounded, and maximized only when it is true', () => {
  assert.deepEqual(normalizeWindowState({ width: 1000.4, height: 700.6, maximized: true }), {
    width: 1000,
    height: 701,
    maximized: true
  })
  assert.equal(normalizeWindowState({ width: 1000, height: 700 })?.maximized, false)
  assert.equal(
    normalizeWindowState({ width: 1000, height: 700, maximized: 'yes' })?.maximized,
    false
  )
})

test('anything that is not a usable size is nothing saved', () => {
  for (const bad of [
    undefined,
    null,
    'wide',
    42,
    {},
    { width: 1000 },
    { width: '1000', height: 700 },
    { width: 0, height: 700 },
    { width: -5, height: 700 },
    { width: NaN, height: 700 },
    { width: Infinity, height: 700 },
    { width: 1e9, height: 700 }
  ]) {
    assert.equal(normalizeWindowState(bad), undefined, JSON.stringify(bad))
  }
})

test('the preferences keep a good state and drop a bad one, and have none by default', () => {
  assert.equal(DEFAULT_PREFERENCES.windowState, undefined)
  assert.equal(normalizePreferences({}).windowState, undefined)
  const kept = normalizePreferences({ windowState: { width: 1000, height: 700, maximized: false } })
  assert.deepEqual(kept.windowState, { width: 1000, height: 700, maximized: false })
  assert.equal('windowState' in normalizePreferences({ windowState: { width: 'x' } }), false)
})
