// Run with `npm test` (Node's built-in runner).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { firstRunPreferences, firstStartQuestions } from './questions.ts'

const linux = {
  platform: 'linux',
  answered: [],
  chdLauncher: '/opt/app/chd',
  chdLinkTaken: false
}

test('Windows asks nothing: its installer has an options page', () => {
  assert.deepEqual(firstStartQuestions({ ...linux, platform: 'win32' }), [])
})

test('a Linux package install asks both', () => {
  assert.deepEqual(firstStartQuestions(linux), ['ai', 'chd'])
})

test('chd is not offered without a launcher that stays in place, or over something else', () => {
  assert.deepEqual(firstStartQuestions({ ...linux, chdLauncher: undefined }), ['ai'])
  assert.deepEqual(firstStartQuestions({ ...linux, chdLinkTaken: true }), ['ai'])
  assert.deepEqual(firstStartQuestions({ ...linux, platform: 'darwin' }), ['ai'])
})

test('an answered question is not asked again', () => {
  assert.deepEqual(firstStartQuestions({ ...linux, answered: ['ai'] }), ['chd'])
  assert.deepEqual(firstStartQuestions({ ...linux, answered: ['ai', 'chd'] }), [])
})

test('the AI menu is off until the app has asked, and Windows keeps the installer choice', () => {
  assert.deepEqual(firstRunPreferences({}, 'linux'), { aiFeaturesEnabled: false })
  assert.deepEqual(firstRunPreferences({ aiFeaturesEnabled: true }, 'linux'), {
    aiFeaturesEnabled: true
  })
  assert.deepEqual(firstRunPreferences({}, 'win32'), {})
  assert.deepEqual(firstRunPreferences({ aiFeaturesEnabled: false }, 'win32'), {
    aiFeaturesEnabled: false
  })
})
