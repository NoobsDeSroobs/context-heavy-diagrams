import { app, ipcMain } from 'electron'
import { isNewerThanApp, stampSavedWith } from '@shared/appVersion'
import { readFile } from 'fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative } from 'path'
import {
  parseDiagram,
  serializeDiagram,
  textReferences,
  type DiagramFile,
  type RequiredTagDefinition
} from '@shared/diagram'
import { writeWhole } from '../writeWhole'
import {
  pushToDiagram,
  type PullSource,
  type PushRequest,
  type PushResult
} from '@shared/tagging/cascade'
import { resolveLinkPath } from '../links/linkPaths'
import { log, reasonOf } from '../log/log'
import { findWindowForPath } from '../windows'

function normalizePath(path: string): string {
  return process.platform === 'win32' ? path.toLowerCase() : path
}

// A diagram's own children/assets/notes colocate in a same-named
// sibling folder (ADR 0005) — e.g. main.chd's children live in
// main/, not directly next to main.chd itself. Mirrors
// linkedDiagramDirFor in links.ts.
function colocationDirFor(diagramPath: string): string {
  const diagramBase = basename(diagramPath, extname(diagramPath))
  return join(dirname(diagramPath), diagramBase)
}

// A link can legitimately point entirely outside its own diagram's folder
// (ADR 0005 — e.g. a diagram for an externally-maintained integrated
// service), including as a plain sibling file sitting right next to it
// rather than nested in its colocation folder. Pushing this diagram's required
// tags onto something like that would reach into a file this diagram doesn't
// own, so a link outside the diagram's own colocation folder is left alone
// (ADR 0115). A same-level sibling .chd is therefore external too, even though
// it's technically inside the same containing directory.
function isUnderRoot(rootColocationDir: string, candidatePath: string): boolean {
  const rel = relative(rootColocationDir, candidatePath)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

// Display form for the lists the renderer shows the user: relative to the
// root diagram's own directory (not its colocation folder), matching how a
// linkedDiagram path already reads on a node (e.g. "main/internal.chd").
function toDisplayPath(rootDiagramPath: string, absolutePath: string): string {
  return relative(dirname(rootDiagramPath), absolutePath).split('\\').join('/')
}

interface Linked {
  path: string
  display: string
}

// The links of one diagram, resolved, each file once (two nodes can share a child), split into those
// inside the diagram's own folder and those outside it.
function resolveLinks(
  rootPath: string,
  relativePaths: string[]
): { inside: Linked[]; external: string[] } {
  const rootDir = colocationDirFor(rootPath)
  const seen = new Set<string>()
  const inside: Linked[] = []
  const external: string[] = []
  for (const rel of relativePaths) {
    const path = resolveLinkPath(rootPath, rel)
    const key = normalizePath(path)
    if (seen.has(key)) continue
    seen.add(key)
    const display = toDisplayPath(rootPath, path)
    if (isUnderRoot(rootDir, path)) inside.push({ path, display })
    else external.push(display)
  }
  return { inside, external }
}

async function readDiagram(
  path: string
): Promise<{ diagram: DiagramFile; textReferences: string[] } | null> {
  try {
    const raw = await readFile(path, 'utf-8')
    return { diagram: parseDiagram(raw), textReferences: textReferences(raw) }
  } catch {
    return null
  }
}

async function readChildren(rootPath: string, relativePaths: string[]): Promise<PullSource> {
  const { inside, external } = resolveLinks(rootPath, relativePaths)
  const children: PullSource['children'] = []
  const unreadable: string[] = []
  for (const link of inside) {
    const diagram = (await readDiagram(link.path))?.diagram
    if (diagram) children.push({ path: link.display, requiredTags: diagram.requiredTags ?? [] })
    else unreadable.push(link.display)
  }
  return { children, external, unreadable }
}

interface Write {
  path: string
  diagram: DiagramFile
  // Its entry in the result.
  child: PushResult['children'][number]
}

// The push as it would be written, without writing it: the result for the person, and the files to
// write. A diagram linked from two nodes is pushed the tags either node has a value for.
async function planPush(
  rootPath: string,
  requests: PushRequest[]
): Promise<{ result: PushResult; writes: Write[] }> {
  const { inside, external } = resolveLinks(
    rootPath,
    requests.map((r) => r.path)
  )
  const tagsByFile = new Map<string, Map<string, RequiredTagDefinition>>()
  for (const request of requests) {
    const key = normalizePath(resolveLinkPath(rootPath, request.path))
    const tags = tagsByFile.get(key) ?? new Map<string, RequiredTagDefinition>()
    for (const tag of request.tags) if (!tags.has(tag.key)) tags.set(tag.key, tag)
    tagsByFile.set(key, tags)
  }

  const result: PushResult = { children: [], external, unreadable: [] }
  const writes: Write[] = []
  for (const link of inside) {
    const tags = [...(tagsByFile.get(normalizePath(link.path))?.values() ?? [])]
    const none = { created: [], updated: [], reset: 0, moved: 0, changed: false }
    if (tags.length === 0) {
      result.children.push({ path: link.display, tags: [], change: none })
      continue
    }
    const read = await readDiagram(link.path)
    if (!read) {
      result.unreadable.push(link.display)
      continue
    }
    const { diagram } = read
    const pushed = pushToDiagram(diagram, tags)
    const child: Write['child'] = {
      path: link.display,
      tags: tags.map((t) => t.key),
      change: pushed.change
    }
    result.children.push(child)
    if (pushed.change.changed) {
      child.open = findWindowForPath(link.path) !== undefined
      child.newer = isNewerThanApp(diagram.savedWith, app.getVersion())
      if (read.textReferences.length > 0) child.textReferences = read.textReferences
      writes.push({
        child,
        path: link.path,
        diagram: {
          ...pushed.diagram,
          savedWith: stampSavedWith(pushed.diagram.savedWith, app.getVersion())
        }
      })
    }
  }
  return { result, writes }
}

export function registerRequiredTagsHandlers(): void {
  ipcMain.handle(
    'requiredTags:readChildren',
    async (_event, diagramPath: string, relativePaths: string[]) =>
      readChildren(diagramPath, relativePaths)
  )

  ipcMain.handle(
    'requiredTags:previewPush',
    async (_event, diagramPath: string, requests: PushRequest[]) =>
      (await planPush(diagramPath, requests)).result
  )

  ipcMain.handle(
    'requiredTags:push',
    async (_event, diagramPath: string, requests: PushRequest[]) => {
      const { result, writes } = await planPush(diagramPath, requests)
      for (const write of writes) {
        try {
          await writeWhole(write.path, serializeDiagram(write.diagram))
        } catch (error) {
          write.child.failed = reasonOf(error)
          log.warn(
            `Required tags could not be pushed to ${write.child.path}: ${write.child.failed}`,
            'Check that the file can be written, then push again.'
          )
        }
      }
      return result
    }
  )
}
