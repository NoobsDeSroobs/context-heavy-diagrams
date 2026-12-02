import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isNewerVersion } from './packVersion.ts'

test('a higher dotted number is newer, a lower or equal one is not', () => {
  assert.equal(isNewerVersion('3.35.0', '3.34.1'), true)
  assert.equal(isNewerVersion('3.10.0', '3.9.9'), true, 'numbers, not text')
  assert.equal(isNewerVersion('4', '3.99.99'), true)
  assert.equal(isNewerVersion('3.34.1', '3.34'), true)
  assert.equal(isNewerVersion('3.34.0', '3.34'), false, 'a missing part is zero')
  assert.equal(isNewerVersion('3.34.1', '3.34.1'), false)
  assert.equal(isNewerVersion('3.33.0', '3.34.1'), false)
})

test('a leading v and trailing text are allowed', () => {
  assert.equal(isNewerVersion('v3.35.0', '3.34.1-beta'), true)
  assert.equal(isNewerVersion('3.35.0', 'v3.35.0 (2026)'), false)
})

test('a pack with no version is brought up to date once, one the app cannot read is left alone', () => {
  assert.equal(isNewerVersion('3.35.0', ''), true)
  assert.equal(isNewerVersion('3.35.0', '  '), true)
  assert.equal(isNewerVersion('3.35.0', 'summer release'), false)
})

test('nothing is offered when the app has no readable version', () => {
  assert.equal(isNewerVersion('', '3.34.1'), false)
  assert.equal(isNewerVersion('unknown', ''), false)
})
