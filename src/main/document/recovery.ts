import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { createHash, randomUUID } from 'crypto'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'fs/promises'
import { join } from 'path'
import { normalizeLegacyFields, parseDiagram, type DiagramFile } from '@shared/diagram'
import { log, reasonOf } from '../log/log'
import { fileStamp } from './fileStamp'
import type { NoteBaseline, RecoverySnapshot } from '@shared/document/documentSave'

// Crash-recovery snapshots (ADR 0040). Stored centrally under userData, never beside the real .chd:
// that would clutter the user's project folder, risk an accidental git commit, and has nowhere to
// live for a never-saved diagram. Each envelope records its own originalPath so a diagram with no
// path yet (originalPath: null) can still be found by the startup orphan scan, which has no path to
// key a lookup on.
// noteDrafts rides alongside the diagram, not inside it: a note edit only becomes part of
// DiagramFile once persistDiagram's flushNotesDrafts writes it to a per-node file at save time
// (Canvas.tsx). Without carrying it here, a crash mid-edit of a node's Note text would recover
// everything except that text.
interface RecoveryEnvelope {
  originalPath: string | null
  savedAt: number
  diagram: DiagramFile
  noteDrafts: Record<string, string>
  // Each draft's note baseline (path, stamp, text) so a restored note can still
  // detect an outside change (ADR 0040). Absent in older snapshots.
  noteBaselines?: Record<string, NoteBaseline>
}

function recoveryDir(): string {
  return join(app.getPath('userData'), 'recovery')
}

async function ensureRecoveryDir(): Promise<string> {
  const dir = recoveryDir()
  await mkdir(dir, { recursive: true })
  return dir
}

function normalizePath(path: string): string {
  return process.platform === 'win32' ? path.toLowerCase() : path
}

// A path-keyed file (hashed, since a raw path isn't filename-safe) once the
// diagram has been saved at least once; otherwise the window's own session
// id, generated at creation and stable for that window's lifetime. The
// renderer decides which applies (it always knows its own currentPath and
// sessionId) — main just needs a stable, collision-free filename either way.
function keyFor(path: string | null, sessionId: string): string {
  return path ? createHash('sha256').update(normalizePath(path)).digest('hex') : sessionId
}

function fileFor(key: string): string {
  return join(recoveryDir(), `${key}.json`)
}

// Snapshots are written one at a time, as a save and the timer can ask at once, and Windows refuses
// a rename onto a file that another rename is putting in place.
let writing: Promise<unknown> = Promise.resolve()

export function writeRecoverySnapshot(
  path: string | null,
  sessionId: string,
  diagram: DiagramFile,
  noteDrafts: Record<string, string>,
  noteBaselines?: Record<string, NoteBaseline>
): Promise<void> {
  const envelope: RecoveryEnvelope = {
    originalPath: path,
    savedAt: Date.now(),
    diagram,
    noteDrafts,
    noteBaselines
  }
  const file = fileFor(keyFor(path, sessionId))
  const next = writing.then(() => writeWhole(file, envelope))
  writing = next.catch(() => {})
  return next
}

// Written beside, flushed to disk and only then renamed into place, so that a crash or a power cut
// leaves the old snapshot or the new one, never a half-written one.
async function writeWhole(file: string, envelope: RecoveryEnvelope): Promise<void> {
  await ensureRecoveryDir()
  const draft = `${file}.${randomUUID()}.tmp`
  try {
    await writeFile(draft, JSON.stringify(envelope), { encoding: 'utf-8', flush: true })
    await rename(draft, file)
  } catch (error) {
    await rm(draft, { force: true })
    throw error
  }
}

async function readEnvelope(file: string): Promise<RecoveryEnvelope | null> {
  try {
    // A snapshot written by an older build carries the diagram and the note drafts under that
    // build's names (`details`).
    const envelope = JSON.parse(await readFile(file, 'utf-8')) as RecoveryEnvelope & {
      detailsDrafts?: Record<string, string>
    }
    return {
      ...envelope,
      diagram: normalizeLegacyFields(envelope.diagram),
      noteDrafts: envelope.noteDrafts ?? envelope.detailsDrafts ?? {}
    }
  } catch (error) {
    // No snapshot is the usual case; one that is there but cannot be used is worth a word.
    const code = (error as NodeJS.ErrnoException).code
    if (code !== 'ENOENT') {
      log.warn(
        `A saved copy of unsaved changes could not be read (${code ?? 'not valid'}).`,
        'The changes from the session that wrote it cannot be restored. Nothing else is affected.'
      )
    }
    return null
  }
}

export async function deleteRecoverySnapshot(
  path: string | null,
  sessionId: string
): Promise<void> {
  try {
    await rm(fileFor(keyFor(path, sessionId)))
  } catch {
    // Nothing to delete — a window that was never dirty never wrote one.
  }
}

async function opens(path: string): Promise<boolean> {
  try {
    parseDiagram(await readFile(path, 'utf-8'))
    return true
  } catch {
    return false
  }
}

// Beside a file that opens, only a newer snapshot is worth surfacing: an older one is a stale
// leftover of a save since superseded, ignored rather than deleted as it is harmless and its key is
// reused. Beside a file that does not open (damaged, or gone) any snapshot is, whatever its age.
export async function checkRecoveryForPath(path: string): Promise<RecoverySnapshot | null> {
  const envelope = await readEnvelope(fileFor(keyFor(path, '')))
  if (!envelope) return null
  const snapshot: RecoverySnapshot = {
    diagram: envelope.diagram,
    noteDrafts: envelope.noteDrafts,
    noteBaselines: envelope.noteBaselines
  }
  const stamp = await fileStamp(path)
  if (!(await opens(path))) return { ...snapshot, unreadable: { savedAt: envelope.savedAt, stamp } }
  const newer = envelope.savedAt > (await stat(path)).mtimeMs
  return newer ? snapshot : null
}

interface OrphanEntry {
  key: string
  snapshot: RecoverySnapshot
}

async function listOrphans(): Promise<OrphanEntry[]> {
  const dir = recoveryDir()
  let entries: string[]
  try {
    entries = await readdir(dir)
  } catch {
    return []
  }
  const orphans: OrphanEntry[] = []
  for (const entry of entries) {
    // Left by a write that was cut off; the snapshot it was to replace is still there.
    if (entry.endsWith('.tmp')) {
      await rm(join(dir, entry), { force: true })
      continue
    }
    const envelope = await readEnvelope(join(dir, entry))
    if (envelope && envelope.originalPath === null) {
      orphans.push({
        key: entry.replace(/\.json$/, ''),
        snapshot: {
          diagram: envelope.diagram,
          noteDrafts: envelope.noteDrafts,
          noteBaselines: envelope.noteBaselines
        }
      })
    }
  }
  return orphans
}

async function discardOrphan(key: string): Promise<void> {
  try {
    await rm(fileFor(key))
  } catch {
    // Already gone — fine.
  }
}

// Run once at app startup (gated by the caller on the real preferences file, see
// appPreferences.ts). Sequential native dialogs, one per orphan: orphans are rare (only diagrams
// that crashed before ever being saved), so no batch UI. Each recovered orphan opens in its own
// window with the snapshot's content, still unsaved (the window gets a fresh session id, see
// windows.ts's createWindow, so periodic autosave picks it up under that identity within ~60s).
// openWindow is injected, not imported from windows.ts, which itself needs
// deleteRecoverySnapshot/newSessionId from this module: that avoids a circular dependency.
// ownerWindow parents the dialog to the app's initial window, because an unparented dialog has no
// guaranteed z-order and has been seen opening behind the app.
export async function runStartupOrphanScan(
  ownerWindow: BrowserWindow,
  openWindow: () => BrowserWindow
): Promise<void> {
  const orphans = await listOrphans()
  for (const orphan of orphans) {
    const result = await dialog.showMessageBox(ownerWindow, {
      type: 'question',
      buttons: ['Recover', 'Discard'],
      defaultId: 0,
      cancelId: 1,
      title: 'Recover unsaved diagram?',
      message: 'A diagram that was never saved has unsaved changes from an unexpected close.',
      detail: 'Recover it into a new window, or discard the recovered copy?'
    })
    if (result.response === 0) {
      const win = openWindow()
      win.webContents.once('did-finish-load', () => {
        win.webContents.send('recovery:loadOrphan', orphan.snapshot)
      })
      await discardOrphan(orphan.key)
    } else {
      await discardOrphan(orphan.key)
    }
  }
}

export function newSessionId(): string {
  return randomUUID()
}

export function registerRecoveryHandlers(): void {
  ipcMain.handle(
    'recovery:write',
    async (
      _event,
      path: string | null,
      sessionId: string,
      diagram: DiagramFile,
      noteDrafts: Record<string, string>,
      noteBaselines?: Record<string, NoteBaseline>
    ) => {
      try {
        await writeRecoverySnapshot(path, sessionId, diagram, noteDrafts, noteBaselines)
      } catch (error) {
        log.warn(
          `The automatic backup of your unsaved changes failed: ${reasonOf(error)}`,
          'Save the diagram now. The backup is what restores your work after a crash, and it is not working; check that the disk has room.'
        )
        throw error
      }
    }
  )

  ipcMain.handle('recovery:delete', async (_event, path: string | null, sessionId: string) => {
    await deleteRecoverySnapshot(path, sessionId)
  })

  ipcMain.handle('recovery:checkForPath', async (_event, path: string) => {
    return checkRecoveryForPath(path)
  })
}
