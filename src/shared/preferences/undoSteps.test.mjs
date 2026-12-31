import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_PREFERENCES, normalizePreferences } from './preferences.ts'
import { resetPreferencesPatch } from './reset.ts'

const stored = (undoSteps) => normalizePreferences({ undoSteps }).undoSteps

test('Undo keeps 100 steps unless the person chose a number, held within its range', () => {
  assert.equal(DEFAULT_PREFERENCES.undoSteps, 100)
  assert.equal(normalizePreferences({}).undoSteps, 100)
  assert.equal(stored(250), 250)
  assert.equal(stored(2), 10)
  assert.equal(stored(99999), 1000)
  assert.equal(stored(20.6), 21)
  assert.equal(stored('50'), 100)
  assert.equal(stored(null), 100)
})

test('Reset preferences leaves the number, which could drop history', () => {
  assert.equal('undoSteps' in resetPreferencesPatch(), false)
})
