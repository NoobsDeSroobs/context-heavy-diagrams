// A link from a note to something in the same diagram: ordinary Markdown whose address is the id of
// an element, a connection or a visibility set. `#<id>` shows it, `#<id>/note` shows it and opens
// its note (docs/file-format.md). Elsewhere it is a link that goes nowhere.

export interface NoteLink {
  id: string
  // Open the target's note as well as showing it.
  note: boolean
}

const NOTE_SUFFIX = '/note'
// What GFM footnotes link with: they are anchors inside the note, not links into the diagram.
const FOOTNOTE_PREFIX = 'user-content-'

function decode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

// The link an address is, or null for any other address.
export function parseNoteLink(href: string | undefined): NoteLink | null {
  if (!href || href[0] !== '#') return null
  let rest = href.slice(1)
  const note = rest.endsWith(NOTE_SUFFIX)
  if (note) rest = rest.slice(0, -NOTE_SUFFIX.length)
  const id = decode(rest)
  if (id === '' || id.startsWith(FOOTNOTE_PREFIX)) return null
  return { id, note }
}

// An id as it stands in a Markdown address: a space or a bracket would end or break the link.
function encodeId(id: string): string {
  return id.replace(/[\s()<>%]/g, (c) =>
    encodeURIComponent(c).replace('(', '%28').replace(')', '%29')
  )
}

// The Markdown to paste into a note. The text is the target's first line of label.
export function noteLinkMarkdown(text: string, id: string, note: boolean): string {
  const shown = (text.split('\n')[0].trim() || 'link').replace(/[\\[\]]/g, '\\$&')
  return `[${shown}](#${encodeId(id)}${note ? NOTE_SUFFIX : ''})`
}

// An inline link's address, or a reference definition's: what comes before the id, then the id.
const ADDRESS = /(\]\(\s*<?#|^ {0,3}\[[^\]\n]+\]:[ \t]*<?#)([^\s)>]+)/gm

// Code shows how a link is written without being one: fenced blocks, then code within a line.
const FENCED = /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1[`~]*[ \t]*$|(?![\s\S]))/gm
const CODE_SPAN = /(`+)(?:(?!\n[ \t]*\n)[\s\S])*?[^`]\1(?!`)/g

// Every link into the diagram that a note holds.
export function noteLinksIn(markdown: string): NoteLink[] {
  const prose = markdown.replace(/\r\n/g, '\n').replace(FENCED, '').replace(CODE_SPAN, '')
  return Array.from(prose.matchAll(ADDRESS)).flatMap((match) => parseNoteLink(`#${match[2]}`) ?? [])
}

// The note text with links to the ids of `newIds` moved to their new ids, for elements that are
// copied together: the copy's links point at the copies, not at the originals.
export function rewriteNoteLinks(markdown: string, newIds: ReadonlyMap<string, string>): string {
  return markdown.replace(ADDRESS, (whole, before: string, address: string) => {
    const link = parseNoteLink(`#${address}`)
    const next = link && newIds.get(link.id)
    if (!link || !next) return whole
    return `${before}${encodeId(next)}${link.note ? NOTE_SUFFIX : ''}`
  })
}
