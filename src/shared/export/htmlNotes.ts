import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkRehype from 'remark-rehype'
import { parseNoteLink, type NoteLink } from '../notes/noteLinks.ts'

// A note (Markdown) as HTML for the HTML export's page, written at export time so the page holds
// static markup and carries no Markdown parser or cleaner of its own. The text is parsed as the app
// parses it (remark with GFM), then written by a writer that knows a short list of tags, escapes every
// text and takes no attribute from the note: raw HTML in a note is dropped by the parser and could not
// get through the writer anyway. A link into the diagram becomes a button the page's script follows
// (only for something in the page, else its text); any other link becomes its text with the address
// after it, an image its alt text, so nothing in the page points outside it.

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

// What a note's link can lead to in the page: elements and connections by id, and the visibility sets
// by their position in the page's list.
export interface NoteTargets {
  items: ReadonlySet<string>
  sets: ReadonlyMap<string, number>
}

function writeNoteLink(link: NoteLink, inner: string, targets: NoteTargets): string {
  const set = targets.sets.get(link.id)
  let to: string
  if (targets.items.has(link.id)) {
    to = `data-go="${escapeHtml(link.id)}"${link.note ? ' data-note' : ''}`
  } else if (set !== undefined) {
    to = `data-go-set="${set}"`
  } else {
    return inner
  }
  return `<button type="button" class="go" ${to}>${inner}</button>`
}

function write(node: HNode, depth: number, targets: NoteTargets): string {
  if (node.type === 'text') return escapeHtml(node.value ?? '')
  // Comments, raw nodes and anything else the tree may hold are dropped.
  if (node.type !== 'root' && node.type !== 'element') return ''
  if (depth > MAX_DEPTH) return escapeHtml(textOf(node))
  const inner = (): string =>
    (node.children ?? []).map((c) => write(c, depth + 1, targets)).join('')
  if (node.type === 'root') return inner()
  const tag = node.tagName ?? ''
  if (HEADING.test(tag)) return `<h4>${inner()}</h4>`
  if (tag === 'a') {
    const href = typeof node.properties?.href === 'string' ? node.properties.href : ''
    const link = parseNoteLink(href)
    if (link) return writeNoteLink(link, inner(), targets)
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

const NO_TARGETS: NoteTargets = { items: new Set(), sets: new Map() }

export function noteToHtml(markdown: string, targets: NoteTargets = NO_TARGETS): string {
  const cut = markdown.length > MAX_NOTE_CHARS
  const source = cut ? markdown.slice(0, MAX_NOTE_CHARS) : markdown
  const tree = processor.runSync(processor.parse(source)) as unknown as HNode
  const html = write(tree, 0, targets)
  return cut ? `${html}<p class="muted">(The rest of this note is not in the export.)</p>` : html
}

// The words of a note, for the page's search: the text without its markup, lower case.
export function noteSearchText(markdown: string): string {
  const tree = processor.runSync(
    processor.parse(markdown.slice(0, MAX_NOTE_CHARS))
  ) as unknown as HNode
  return textOf(tree).replace(/\s+/g, ' ').trim().toLowerCase()
}
