import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkRehype from 'remark-rehype'

// A note (Markdown) as HTML for the HTML export's page, written at export time so the page holds
// static markup and carries no Markdown parser or cleaner of its own. The text is parsed as the app
// parses it (remark with GFM), then written by a writer that knows a short list of tags and writes no
// attribute at all, and escapes every text: raw HTML in a note is dropped by the parser and could not
// get through the writer anyway. A link becomes its text with the address after it, an image its
// alt text, so nothing in the page points anywhere.

// A longer note is cut, so one huge note cannot make the export slow or the page heavy.
export const MAX_NOTE_CHARS = 200_000
// Nesting deeper than this (quotes inside quotes) is written as its text only.
const MAX_DEPTH = 60

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkRehype)

// The part of a hast node the writer reads.
interface HNode {
  type: string
  value?: string
  tagName?: string
  properties?: Record<string, unknown>
  children?: HNode[]
}

const KEEP = new Set([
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
  'td'
])
const HEADING = /^h[1-6]$/

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })
}

function textOf(node: HNode): string {
  if (node.type === 'text') return node.value ?? ''
  return (node.children ?? []).map(textOf).join('')
}

function write(node: HNode, depth: number): string {
  if (node.type === 'text') return escapeHtml(node.value ?? '')
  // Comments, raw nodes and anything else the tree may hold are dropped.
  if (node.type !== 'root' && node.type !== 'element') return ''
  if (depth > MAX_DEPTH) return escapeHtml(textOf(node))
  const inner = (): string => (node.children ?? []).map((c) => write(c, depth + 1)).join('')
  if (node.type === 'root') return inner()
  const tag = node.tagName ?? ''
  if (HEADING.test(tag)) return `<h4>${inner()}</h4>`
  if (tag === 'a') {
    const href = typeof node.properties?.href === 'string' ? node.properties.href : ''
    return href ? `${inner()} <span class="url">(${escapeHtml(href)})</span>` : inner()
  }
  if (tag === 'img') {
    return escapeHtml(typeof node.properties?.alt === 'string' ? node.properties.alt : '')
  }
  // A task list's box, as text: the page has no inputs in a note.
  if (tag === 'input') return node.properties?.checked ? '☑' : '☐'
  if (tag === 'br' || tag === 'hr') return `<${tag}>`
  if (KEEP.has(tag)) return `<${tag}>${inner()}</${tag}>`
  // An element the writer does not know: its text, none of its markup.
  return inner()
}

export function noteToHtml(markdown: string): string {
  const cut = markdown.length > MAX_NOTE_CHARS
  const source = cut ? markdown.slice(0, MAX_NOTE_CHARS) : markdown
  const tree = processor.runSync(processor.parse(source)) as unknown as HNode
  const html = write(tree, 0)
  return cut ? `${html}<p class="muted">(The rest of this note is not in the export.)</p>` : html
}

// The words of a note, for the page's search: the text without its markup, lower case.
export function noteSearchText(markdown: string): string {
  const tree = processor.runSync(
    processor.parse(markdown.slice(0, MAX_NOTE_CHARS))
  ) as unknown as HNode
  return textOf(tree).replace(/\s+/g, ' ').trim().toLowerCase()
}
