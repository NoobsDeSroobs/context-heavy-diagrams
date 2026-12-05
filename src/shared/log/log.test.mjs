// Run with `npm test` (Node's built-in runner; TypeScript is type-stripped).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scrubText } from './scrub.ts'
import { createLogBuffer, formatLog, groupIncidents } from './logBuffer.ts'
import { createStderrLog, verboseRequested } from './stderrLog.ts'

test('a path loses its folders, a name with spaces in the folder too', () => {
  assert.equal(
    scrubText("ENOENT: no such file or directory, open 'C:\\Users\\Jane Doe\\Docs\\icons\\db.svg'"),
    "ENOENT: no such file or directory, open 'db.svg'"
  )
  assert.equal(scrubText('could not read /home/jane/work/app/a.chd'), 'could not read a.chd')
  assert.equal(scrubText('could not read D:/My Diagrams/a.chd'), 'could not read a.chd')
  assert.equal(scrubText('share \\\\server\\team\\a.chd is gone'), 'share a.chd is gone')
  assert.equal(scrubText('file:///C:/Users/jane/a.chd'), 'a.chd')
})

test('a URL keeps its host and loses the rest', () => {
  assert.equal(
    scrubText('blocked request to https://example.com/track?user=jane#x'),
    'blocked request to https://example.com'
  )
})

test('words that only look like paths are left alone', () => {
  assert.equal(
    scrubText('read and/or write failed, 3/4 done'),
    'read and/or write failed, 3/4 done'
  )
})

test('a long message is cut to a few lines and a limited length', () => {
  const stack = ['Error: boom', 'at a', 'at b', 'at c', 'at d', 'at e'].join('\n')
  assert.equal(scrubText(stack), 'Error: boom\nat a\nat b\nat c')
  assert.equal(scrubText('x'.repeat(2000)).length, 601)
})

test('the buffer keeps warnings and errors, scrubbed, and counts a repeat', () => {
  let t = 1000
  const buffer = createLogBuffer({ now: () => t++ })
  assert.equal(buffer.add('info', 'main', 'hello'), null)
  buffer.add('warn', 'main', "could not read 'C:\\Users\\jane\\a.svg'", 'Link the icon again.')
  buffer.add('warn', 'main', "could not read 'C:\\Users\\jane\\a.svg'", 'Link the icon again.')
  buffer.add('error', 'window', 'Uncaught TypeError')
  const entries = buffer.entries()
  assert.equal(entries.length, 2)
  assert.deepEqual(
    entries.map((e) => [e.level, e.source, e.message, e.hint, e.count]),
    [
      ['warn', 'main', "could not read 'a.svg'", 'Link the icon again.', 2],
      ['error', 'window', 'Uncaught TypeError', undefined, 1]
    ]
  )
  buffer.clear()
  assert.deepEqual(buffer.entries(), [])
})

test('the buffer is a ring: the oldest entries go first', () => {
  const buffer = createLogBuffer({ capacity: 3 })
  for (let i = 0; i < 5; i++) buffer.add('warn', 'main', `m${i}`)
  assert.deepEqual(
    buffer.entries().map((e) => e.message),
    ['m2', 'm3', 'm4']
  )
})

test('a copy of the log says what version made it and what to do', () => {
  const buffer = createLogBuffer({ now: () => Date.UTC(2026, 11, 5, 10, 15, 2) })
  buffer.add('warn', 'main', 'icon not found: db.svg', 'Link the icon again.')
  assert.equal(
    formatLog(buffer.entries(), 'Context-Heavy Diagrams 0.19.0, win32'),
    [
      'Context-Heavy Diagrams 0.19.0, win32',
      '',
      'Incident 1',
      '1.1 2026-12-05 10:15:02Z WARN  [main] icon not found: db.svg',
      '    What to do: Link the icon again.'
    ].join('\n')
  )
})

test('entries close in time are one incident, and a pause starts the next', () => {
  let t = Date.UTC(2026, 11, 5, 10, 0, 0)
  const buffer = createLogBuffer({ now: () => t })
  buffer.add('error', 'window', 'blocked')
  t += 500
  buffer.add('error', 'window', 'fetch failed')
  t += 10_000
  buffer.add('warn', 'main', 'later')
  assert.deepEqual(
    groupIncidents(buffer.entries()).map((g) => g.map((e) => e.message)),
    [['blocked', 'fetch failed'], ['later']]
  )
  const copy = formatLog(buffer.entries(), 'h')
  assert.match(copy, /^Incident 1$/m)
  assert.match(copy, /^1\.2 .* fetch failed$/m)
  assert.match(copy, /^Incident 2$/m)
  assert.match(copy, /^2\.1 .* later$/m)
})

test('verbose output is off unless asked for, and goes to the writer it is given', () => {
  assert.equal(verboseRequested(['edit', 'a.chd'], {}), false)
  assert.equal(verboseRequested(['edit', '--verbose'], {}), true)
  assert.equal(verboseRequested([], { CHD_LOG: 'debug' }), true)

  const lines = []
  createStderrLog(false, (line) => lines.push(line)).debug('quiet')
  createStderrLog(true, (line) => lines.push(line)).debug('loud')
  assert.deepEqual(lines, ['chd: [debug] loud'])
})
