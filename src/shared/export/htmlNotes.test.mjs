import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { MAX_NOTE_CHARS, escapeHtml, noteSearchText, noteToHtml } from './htmlNotes.ts'
import { sha256Base64 } from './sha256.ts'

const HOSTILE = `# Title <script>alert(1)</script>

<script>alert(2)</script>
<img src=x onerror=alert(3)>
<iframe src="http://evil.example"></iframe>
<style>body{display:none}</style>
<!-- hidden -->
<a href="javascript:alert(4)" onclick="alert(5)">raw anchor</a>

[md link](javascript:alert(6)) and [fine](https://example.com/a?b=1&c=2)

![tracking pixel](http://evil.example/p.png)

</script><script>alert(7)</script>

| a | b |
|---|---|
| **x** | \`</script>\` |

- [ ] task
- [x] done <b onmouseover=alert(8)>bold</b>

\`\`\`html
<script>alert(9)</script>
\`\`\`
`

test('a hostile note produces no script, handler, link, image, style or comment', () => {
  const html = noteToHtml(HOSTILE)
  for (const bad of [
    /<script/i,
    /<iframe/i,
    /<style/i,
    /<img/i,
    /\son[a-z]+\s*=/i,
    /href\s*=/i,
    /src\s*=/i,
    /<!--/,
    /<a[\s>]/i,
    /<input/i
  ]) {
    assert.doesNotMatch(html, bad, `output matches ${bad}`)
  }
})

test('every tag in the output is one the writer knows, and none has an attribute', () => {
  const allowed = new Set([
    'p',
    'ul',
    'ol',
    'li',
    'strong',
    'em',
    'del',
    'code',
    'pre',
    'blockquote',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
    'h4',
    'br',
    'hr',
    'span'
  ])
  for (const m of noteToHtml(HOSTILE).matchAll(/<\/?([a-z0-9]+)([^>]*)>/gi)) {
    assert.ok(allowed.has(m[1].toLowerCase()), `unexpected tag ${m[1]}`)
    // the only attribute is the class of the address span
    if (m[2].trim() !== '') assert.equal(m[2].trim(), 'class="url"')
  }
})

test('text is escaped and links keep their address as text', () => {
  const html = noteToHtml('1 < 2 & [a link](https://example.com/?a=1&b=2)')
  assert.match(html, /1 &lt; 2 &amp; a link/)
  assert.match(html, /<span class="url">\(https:\/\/example\.com\/\?a=1&amp;b=2\)<\/span>/)
})

test('Markdown a note is meant to hold comes out as markup', () => {
  const html = noteToHtml(
    '# T\n\n- a\n- b\n\n| x | y |\n|---|---|\n| 1 | 2 |\n\n> q\n\n`c` **b** *e*\n'
  )
  for (const part of [
    '<h4>T</h4>',
    '<ul>',
    '<li>a</li>',
    '<table>',
    '<td>1</td>',
    '<blockquote>',
    '<code>c</code>',
    '<strong>b</strong>',
    '<em>e</em>'
  ]) {
    assert.ok(html.includes(part), `missing ${part}`)
  }
})

test('task list boxes become text', () => {
  const html = noteToHtml('- [x] done\n- [ ] open\n')
  assert.match(html, /☑ done/)
  assert.match(html, /☐ open/)
})

test('a very long note is cut and says so', () => {
  const html = noteToHtml('word '.repeat(MAX_NOTE_CHARS / 4))
  assert.match(html, /not in the export/)
})

test('deep nesting does not overflow the stack', () => {
  const html = noteToHtml('> '.repeat(500) + 'deep')
  assert.ok(html.includes('deep'))
})

test('search text is the words without markup', () => {
  assert.equal(
    noteSearchText('# Hello\n\nSome **Bold** [link](https://x.y)'),
    'hello some bold link'
  )
})

test('escapeHtml covers the five characters', () => {
  assert.equal(escapeHtml(`&<>"'`), '&amp;&lt;&gt;&quot;&#39;')
})

test('sha256Base64 matches Node for several lengths', () => {
  for (const text of [
    '',
    'abc',
    'a'.repeat(55),
    'a'.repeat(56),
    'a'.repeat(64),
    'ünïcödé \u{1F600}',
    'x'.repeat(1000)
  ]) {
    assert.equal(
      sha256Base64(text),
      createHash('sha256').update(text, 'utf8').digest('base64'),
      JSON.stringify(text.slice(0, 20))
    )
  }
})

test('a link into the diagram is a button for what the page holds, else only its text', () => {
  const targets = { items: new Set(['a', 'x"y']), sets: new Map([['s', 0]]) }
  const html = noteToHtml(
    '[A](#a) [note of A](#a/note) [set](#s) [gone](#nope) [odd](#x%22y)',
    targets
  )
  assert.match(html, /<button type="button" class="go" data-go="a">A<\/button>/)
  assert.match(html, /<button type="button" class="go" data-go="a" data-note>note of A<\/button>/)
  assert.match(html, /<button type="button" class="go" data-go-set="0">set<\/button>/)
  assert.match(html, /<\/button> gone <button/)
  assert.match(html, /data-go="x&quot;y"/)
  assert.doesNotMatch(html, /#|href/)
  // With nothing to lead to, a link into the diagram is its text.
  assert.equal(noteToHtml('[A](#a)'), '<p>A</p>')
})
