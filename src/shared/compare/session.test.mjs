import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readNotesContent } from './session.ts'

test('note changes sent by a window are taken as they are', () => {
  const sent = { a: { state: 'changed', preview: ['− old', '+ new'] } }
  assert.deepEqual(readNotesContent(sent), sent)
})

test('whatever is not a note change is left out', () => {
  assert.deepEqual(
    readNotesContent({
      a: { state: 'gone', preview: [] },
      b: { state: 'added', preview: [1] },
      c: { state: 'added' },
      d: null
    }),
    {}
  )
  for (const raw of [undefined, null, 'x', []]) assert.deepEqual(readNotesContent(raw), {})
})
