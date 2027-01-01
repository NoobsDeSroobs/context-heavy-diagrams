import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  rename,
  rmdir,
  stat,
  unlink,
  writeFile
} from 'fs/promises'
// Replacing a file (a note, the diagram) goes through `deps.write`; `writeFile` is for new files only.
import { basename, dirname, join } from 'path'
import type { AssetOp } from '../../shared/document/saveAsCopy'
import type {
  Conflict,
  DeletedNote,
  NoteOp,
  SavedNote,
  SaveOutcome,
  Stamp
} from '../../shared/document/documentSave'

// Executes a save plan (see src/shared/document/documentSave.ts and ADR 0040): checks
// every file it is about to overwrite against the disk, saves everything that
// does NOT conflict, and reports what was held back so the caller can ask about
// it at the end. Writes happen in the crash-safe order — new/changed files,
// then the diagram, then old paths removed — so that at every instant the
// on-disk diagram points only at files that exist. No rollback: on a failure
// part-way, what was completed is reported so the caller updates exactly those
// baselines.
//
// Free of Electron and of any project imports (dependencies are injected) so
// it can be tested against a real temp directory with plain node:test.

export interface SaveRequest {
  // Absolute path of the diagram file; note paths are relative to its folder.
  diagramPath: string
  writeHub: boolean
  expectedHubStamp: Stamp
  ops: NoteOp[]
  // The user already chose "overwrite" after seeing the conflicts.
  overwrite: boolean
  // Save As: the folder of the diagram's previous file, which `copy` ops read from.
  copyFromDir?: string
  // Save As: files copied or written before the diagram, each to a place that is free.
  assets?: AssetOp[]
  // Notes of removed elements, deleted last and only once the diagram without them is written.
  deleteNotes?: string[]
}

export interface ExecDeps {
  // Resolves a stored note path against the diagram's folder, or null if it
  // would reach outside it (containedPath.ts, ADR 0115).
  contain: (baseDir: string, relativePath: string) => string | null
  stamp: (absolutePath: string) => Promise<Stamp>
  // Replaces a file's content so that being cut off leaves the old or the new (writeWhole.ts).
  write: (absolutePath: string, content: string) => Promise<void>
  // Called after the note files are in place. `revertNodeIds` are nodes whose
  // note is NOT at its new path (a move with no source file, or an op held
  // back by a conflict) — the diagram must keep pointing at the old path (or at
  // nothing, for a brand-new note) instead of at a file that doesn't exist.
  // `renamed` is where a renamed note went when that is not where it was planned.
  serializeHub: (revertNodeIds: string[], renamed: Record<string, string>) => string
  // Whether a note of a removed element may be deleted: it is a note file, and the diagram being
  // saved no longer refers to it. Without it nothing is deleted.
  mayDelete?: (relativePath: string) => boolean
}

// Both sides known and different. Unknown baseline (null) or a vanished file is
// never a conflict: there is nothing of the outside world's to lose.
function changedOnDisk(expected: Stamp, current: Stamp): boolean {
  return expected !== null && current !== null && expected !== current
}

// An op that changes which path the diagram must reference (a rename or a new
// note), as opposed to rewriting a note in place.
function changesReference(op: NoteOp): boolean {
  return op.kind !== 'write' || op.from !== op.to
}

function changesCaseOnly(op: NoteOp): boolean {
  return op.from !== null && op.from !== op.to && op.from.toLowerCase() === op.to.toLowerCase()
}

// The same file under two names (Save As in the same folder keeps the notes where they are).
async function sameFile(a: string, b: string): Promise<boolean> {
  try {
    const [x, y] = await Promise.all([stat(a, { bigint: true }), stat(b, { bigint: true })])
    return x.ino !== 0n && x.ino === y.ino && x.dev === y.dev
  } catch {
    return false
  }
}

export async function executeSave(req: SaveRequest, deps: ExecDeps): Promise<SaveOutcome> {
  const baseDir = dirname(req.diagramPath)
  // Note paths come from the diagram file, which is untrusted once diagrams are
  // shared (ADR 0115): a path outside the diagram's folder is never copied from,
  // written to or deleted. `inside` returns null for one; `mustBeInside` fails.
  const inside = (rel: string): string | null => deps.contain(baseDir, rel)
  const mustBeInside = (rel: string): string => {
    const path = inside(rel)
    if (path === null)
      throw new Error(`"${rel}" is outside the diagram's folder, so it was not touched`)
    return path
  }
  // The other diagrams in this folder, read once and only if a file is about to be removed. A note
  // one of them still names is never removed here: the file may be shared (a diagram made from
  // another keeps pointing at its notes), and a move or a delete in this diagram must not take it
  // from that one.
  let siblingTexts: string[] | null = null
  const neighbours = async (): Promise<string[]> => {
    if (siblingTexts === null) {
      siblingTexts = []
      try {
        for (const name of await readdir(baseDir)) {
          if (!/\.chd$/i.test(name) || name === basename(req.diagramPath)) continue
          siblingTexts.push(await readFile(join(baseDir, name), 'utf-8').catch(() => ''))
        }
      } catch {
        // A folder that cannot be listed has no neighbours to protect.
      }
    }
    return siblingTexts
  }
  // Ignoring capitals: on Windows and macOS such names are one file.
  const namedByAnotherDiagram = async (rel: string): Promise<boolean> =>
    (await neighbours()).some((text) => text.toLowerCase().includes(rel.toLowerCase()))
  const namedInOtherCapitals = async (rel: string): Promise<boolean> =>
    (await neighbours()).some(
      (text) => !text.includes(rel) && text.toLowerCase().includes(rel.toLowerCase())
    )

  // A note never replaces a file it was not read from: that may be a note this element lost its
  // link to, or another diagram's (ADR 0040). A new note asks (step 1). A renamed one is still
  // renamed, to the next free number, as two labels alike are.
  const skippedMoves: string[] = []
  const renamed: Record<string, string> = {}

  // Whether the file at `rel` holds something other than what `own` is about to put there.
  const holdsOtherText = async (rel: string, own: Buffer | null): Promise<boolean> => {
    const path = inside(rel)
    const there = path === null ? null : await readFile(path).catch(() => null)
    return there !== null && (own === null || !there.equals(own))
  }

  // Whether a renamed note may not have the name `rel`. The same file under two names (a change
  // of capitals, where the file system ignores them) is its own.
  const isTaken = async (from: string, rel: string, own: Buffer | null): Promise<boolean> => {
    if (await namedInOtherCapitals(rel)) return true
    const path = inside(rel)
    if (path === null || (await sameFile(from, path))) return false
    return holdsOtherText(rel, own)
  }

  const ops: NoteOp[] = []
  for (const op of req.ops) {
    const from = op.kind === 'copy' || op.from === null ? null : inside(op.from)
    // Not a rename, or a path outside the folder, which is never used in place of another.
    if (op.kind === 'copy' || op.from === op.to || from === null || inside(op.to) === null) {
      ops.push(op)
      continue
    }
    const own =
      op.kind === 'write'
        ? Buffer.from(op.content, 'utf-8')
        : await readFile(from).catch(() => null)
    // A move with nothing to move is dealt with where moves are made.
    if (own === null) {
      ops.push(op)
      continue
    }
    let to = op.to
    for (let n = 1; to !== op.from && (await isTaken(from, to, own)); n += 1) {
      to = op.to.replace(/(\.[^./]*)?$/, `-${n}$1`)
    }
    if (to === op.to) ops.push(op)
    // It already has that number: there is nothing to move.
    else if (op.kind === 'move' && to === op.from) skippedMoves.push(op.nodeId)
    else {
      renamed[op.nodeId] = to
      ops.push({ ...op, to })
    }
  }

  // 1. Find what conflicts — but don't stop: everything else still saves.
  const conflicts: Conflict[] = []
  const conflictedNodes = new Set<string>()
  let hubHeld = false
  if (!req.overwrite) {
    if (req.writeHub && changedOnDisk(req.expectedHubStamp, await deps.stamp(req.diagramPath))) {
      hubHeld = true
      conflicts.push({ kind: 'hub', path: req.diagramPath })
    }
    for (const op of ops) {
      if (op.kind !== 'write') continue
      if (op.from === null) {
        if (await holdsOtherText(op.to, Buffer.from(op.content, 'utf-8'))) {
          conflicts.push({ kind: 'note', path: op.to, nodeId: op.nodeId, exists: true })
          conflictedNodes.add(op.nodeId)
        }
        continue
      }
      // An outside "old" path is never read or removed, so it cannot conflict.
      const from = inside(op.from)
      if (from !== null && changedOnDisk(op.expectedStamp, await deps.stamp(from))) {
        conflicts.push({ kind: 'note', path: op.from, nodeId: op.nodeId })
        conflictedNodes.add(op.nodeId)
      }
    }
  }
  // A conflicting note is held back. So is any create/rename while the diagram
  // itself is held back: the diagram can't be updated to point at it, and a
  // rename would delete the name the (unchanged) diagram still uses.
  const runNow = ops.filter(
    (op) => !conflictedNodes.has(op.nodeId) && !(hubHeld && changesReference(op))
  )
  const heldNodeIds = ops.filter((op) => !runNow.includes(op)).map((op) => op.nodeId)

  const notes: Record<string, SavedNote> = {}
  const warnings: string[] = []
  // Renames that only change capitals and were made by renaming: there is no old file to remove.
  const recased = new Set<string>()
  let hubWritten = false
  let hubStamp: Stamp = null

  try {
    // 1b. Save As: the images and linked diagrams. Nothing is ever replaced, so every place is
    //     checked before the first file is written.
    const assets = req.assets ?? []
    const assetPaths = assets.map((asset) => mustBeInside(asset.to))
    for (const [i, to] of assetPaths.entries()) {
      if ((await deps.stamp(to)) !== null) {
        throw new Error(`"${assets[i].to}" already exists, so nothing was copied`)
      }
    }
    for (const [i, asset] of assets.entries()) {
      const to = assetPaths[i]
      await mkdir(dirname(to), { recursive: true })
      if (asset.kind === 'write') {
        await writeFile(to, asset.content, 'utf-8')
        continue
      }
      const from = req.copyFromDir === undefined ? null : deps.contain(req.copyFromDir, asset.from)
      if (from === null || (await deps.stamp(from)) === null) {
        warnings.push(`${asset.from} was not found, so it was not copied.`)
        continue
      }
      await copyFile(from, to)
    }

    // 2. New and changed note files (a move copies, so the old name is still
    //    valid until the diagram points elsewhere).
    for (const op of runNow) {
      const to = mustBeInside(op.to)
      await mkdir(dirname(to), { recursive: true })
      // Where the file system ignores capitals, both names are one file: copying and then removing
      // the old name would remove the note. Renaming it is right on every system.
      let renamed = false
      if (op.kind !== 'copy' && op.from !== null && changesCaseOnly(op)) {
        const from = inside(op.from)
        if (from !== null && (await deps.stamp(to)) !== null) {
          await rename(from, to)
          recased.add(op.nodeId)
          renamed = true
        }
      }
      if (op.kind === 'write') {
        await deps.write(to, op.content)
      } else if (op.kind === 'copy') {
        // Read from the previous folder; a source that is missing, or outside it, copies
        // nothing and the node keeps its old path.
        const from = req.copyFromDir === undefined ? null : deps.contain(req.copyFromDir, op.from)
        if (from === null || (await deps.stamp(from)) === null) {
          skippedMoves.push(op.nodeId)
          continue
        }
        if (!(await sameFile(from, to))) {
          if ((await deps.stamp(to)) === null) {
            await copyFile(from, to)
          } else if (!(await readFile(from)).equals(await readFile(to))) {
            // Never replace a file that is already there: it may be another diagram's note.
            warnings.push(
              `${op.to} already exists with other text, so it was kept and the saved diagram uses it.`
            )
          }
        }
      } else if (!renamed) {
        // A move whose source is outside the folder is treated as having no
        // source: nothing is copied, and the node keeps its old path.
        const from = inside(op.from)
        const exists = from !== null && (await deps.stamp(from)) !== null
        if (!exists) {
          skippedMoves.push(op.nodeId)
          continue
        }
        await copyFile(from, to)
      }
      notes[op.nodeId] = { path: op.to, stamp: await deps.stamp(to) }
    }

    // 3. The diagram, now that every path it mentions exists.
    if (req.writeHub && !hubHeld) {
      await deps.write(
        req.diagramPath,
        deps.serializeHub([...skippedMoves, ...heldNodeIds], renamed)
      )
      hubWritten = true
      hubStamp = await deps.stamp(req.diagramPath)
    }
  } catch (error) {
    return {
      status: 'failed',
      error: error instanceof Error ? error.message : String(error),
      hubWritten,
      hubStamp,
      notes
    }
  }

  // 4. Old names last. Best effort: a leftover file is a warning, not a
  //    failed save — the new state is already fully in place.
  const emptied = new Set<string>()
  for (const op of runNow) {
    if (op.kind === 'copy' || op.from === null || op.from === op.to || !(op.nodeId in notes))
      continue
    if (recased.has(op.nodeId)) continue
    const from = inside(op.from)
    if (from === null || (await namedByAnotherDiagram(op.from))) continue
    try {
      await unlink(from)
      emptied.add(dirname(from))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        warnings.push(`Couldn't remove the old file ${op.from}`)
      }
    }
  }

  // 4b. The notes of removed elements, now that the diagram no longer points at them. Never a file
  //     a note op just wrote, never one outside the folder, and nothing at all while the diagram is
  //     held back (the diagram on disk still points at them). The text is handed back so undoing the
  //     removal can write it again.
  const deletedNotes: DeletedNote[] = []
  if (hubWritten && deps.mayDelete) {
    const written = new Set(runNow.map((op) => op.to.toLowerCase()))
    for (const rel of req.deleteNotes ?? []) {
      if (written.has(rel.toLowerCase()) || !deps.mayDelete(rel)) continue
      const file = inside(rel)
      if (file === null || (await namedByAnotherDiagram(rel))) continue
      try {
        const content = await readFile(file, 'utf-8')
        await unlink(file)
        deletedNotes.push({ path: rel, content })
        emptied.add(dirname(file))
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          warnings.push(`Couldn't delete the note ${rel}`)
        }
      }
    }
  }

  // 5. A folder the moves left empty goes too (notes moving from details/ to notes/ would
  //    otherwise leave the old folder behind). rmdir refuses a folder that still has anything
  //    in it, so this never removes content; the diagram's own folder is never a candidate.
  for (const folder of emptied) {
    if (folder === baseDir) continue
    await rmdir(folder).catch(() => undefined)
  }

  // What is still to do if the caller resolves the conflicts (a second request
  // with overwrite). The diagram must be rewritten if it was held, or if any
  // remaining op changes a path it references.
  const pending = ops.filter((op) => !(op.nodeId in notes) && !skippedMoves.includes(op.nodeId))
  return {
    status: 'saved',
    hubWritten,
    hubStamp,
    notes,
    skippedMoves,
    warnings,
    conflicts,
    remaining: {
      hub: (req.writeHub && !hubWritten) || pending.some(changesReference),
      nodeIds: pending.map((op) => op.nodeId)
    },
    deletedNotes
  }
}
