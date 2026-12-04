// Run with `npm test`. Starred diagrams in File -> Recent Diagrams.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isStarred, recentMenuEntries, toggleStarred } from './starredDiagrams.ts'
import { DEFAULT_PREFERENCES, normalizePreferences } from './preferences.ts'

test('starring adds the path last and unstarring removes it', () => {
  assert.deepEqual(toggleStarred(undefined, '/a.chd'), ['/a.chd'])
  assert.deepEqual(toggleStarred(['/a.chd'], '/b.chd'), ['/a.chd', '/b.chd'])
  assert.deepEqual(toggleStarred(['/a.chd', '/b.chd'], '/a.chd'), ['/b.chd'])
  assert.equal(isStarred(['/a.chd'], '/a.chd'), true)
  assert.equal(isStarred(undefined, '/a.chd'), false)
})

test('the menu lists the starred first, then the recent ones that are not starred', () => {
  const { starred, recent } = recentMenuEntries(['/r1', '/s1', '/r2'], ['/s2', '/s1'], 10)
  assert.deepEqual(starred, ['/s2', '/s1'])
  assert.deepEqual(recent, ['/r1', '/r2'])
})

test('the starred do not use up the limit and the limit cuts only the others', () => {
  const { starred, recent } = recentMenuEntries(['/r1', '/r2', '/r3'], ['/s1', '/s2', '/s3'], 2)
  assert.equal(starred.length, 3)
  assert.deepEqual(recent, ['/r1', '/r2'])
})

test('a starred diagram that is no longer among the recent ones is still listed', () => {
  assert.deepEqual(recentMenuEntries([], ['/old'], 1), { starred: ['/old'], recent: [] })
  assert.deepEqual(recentMenuEntries(undefined, undefined, 5), { starred: [], recent: [] })
})

test('a path in both lists shows once, as starred, and a repeat in either list is dropped', () => {
  const { starred, recent } = recentMenuEntries(['/a', '/a', '/b'], ['/a', '/a'], 10)
  assert.deepEqual(starred, ['/a'])
  assert.deepEqual(recent, ['/b'])
})

test('lowering the limit never drops a starred diagram from the stored preferences', () => {
  const prefs = normalizePreferences({
    recentDiagrams: ['/r1', '/r2', '/r3'],
    starredDiagrams: ['/s1', '/s1', '', '/s2'],
    recentDiagramsLimit: 1
  })
  assert.deepEqual(prefs.recentDiagrams, ['/r1'])
  assert.deepEqual(prefs.starredDiagrams, ['/s1', '/s2'])
})

test('with nothing starred the preference stays absent', () => {
  assert.equal(normalizePreferences({}).starredDiagrams, undefined)
  assert.equal(DEFAULT_PREFERENCES.starredDiagrams, undefined)
})
