// Which note files an element leaves behind when it goes. Pure, so the editor's save, the assistant
// tools and the command line decide it the same way. Paths are relative to the diagram, '/'-separated.

export interface ElementWithData {
  id: string
  data?: Record<string, unknown>
}

// Compared without case or a leading "./": a folder moves between systems.
export const comparablePath = (path: string): string =>
  path.replaceAll('\\', '/').replace(/^\.\//, '').toLowerCase()

// Every file an element's data points at as a document: its note and its reference files.
function documentsOf(node: ElementWithData): string[] {
  const data = node.data ?? {}
  const out: string[] = []
  if (typeof data.notes === 'string' && data.notes !== '') out.push(data.notes)
  if (Array.isArray(data.references)) {
    for (const ref of data.references) if (typeof ref === 'string') out.push(ref)
  }
  return out
}

// The files the diagram refers to as documents, in comparable form.
export function referencedDocuments(nodes: readonly ElementWithData[]): Set<string> {
  return new Set(nodes.flatMap(documentsOf).map(comparablePath))
}

// node id -> the path of its note, for the elements that have one.
export function notePathsOf(nodes: readonly ElementWithData[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const node of nodes) {
    const notes = node.data?.notes
    if (typeof notes === 'string' && notes !== '') out[node.id] = notes
  }
  return out
}

// A note nothing refers to as soon as its element is gone. `before` is what the elements pointed at
// when the diagram was last loaded or saved. A note another remaining element points at is kept (a
// pasted copy that still shares it, until the next save gives it a file of its own), and so is one
// that sits outside the diagram's own folder.
export function notesOfRemovedElements(
  before: Readonly<Record<string, string>>,
  remaining: readonly ElementWithData[]
): string[] {
  const live = new Set(remaining.map((n) => n.id))
  const kept = referencedDocuments(remaining)
  // A guard that ignores case is the careful side: on a system that tells two names apart a note is
  // only kept when it should not be.
  const out = new Set<string>()
  for (const [id, path] of Object.entries(before)) {
    if (live.has(id) || kept.has(comparablePath(path)) || isOutside(path)) continue
    out.add(path)
  }
  return [...out]
}

// A path that leaves the diagram's folder, or is absolute: never touched (ADR 0115).
export function isOutside(path: string): boolean {
  const p = path.replaceAll('\\', '/')
  return p.startsWith('/') || /^[A-Za-z]:/.test(p) || p.split('/').includes('..')
}

// The kinds of file a note can be: only these are ever deleted as a note.
export const isNoteFileName = (path: string): boolean => /\.(md|txt)$/i.test(path)
