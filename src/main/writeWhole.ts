// Replaces a file so that a crash, a power cut or a full disk leaves the old content or the new one,
// never part of either (ADR 0040): written beside, flushed, then renamed into place. Free of Electron
// and of project imports, so that it can be tested with plain node:test.
import { randomUUID } from 'crypto'
import {
  accessSync,
  constants,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from 'fs'
import { access, chmod, realpath, rename, rm, stat, writeFile } from 'fs/promises'
import { dirname, join } from 'path'

// What a folder that takes no new files, or a file another program holds (Windows), refuses with.
// Writing in place still works for those, and is all that does.
const REFUSALS = ['EPERM', 'EACCES', 'EBUSY']
const refused = (error: unknown): boolean =>
  REFUSALS.includes((error as NodeJS.ErrnoException).code ?? '')

// A virus scanner or a sync client holds a file for a moment, so a refused rename is tried again.
const RETRY_AFTER_MS = [50, 100, 200]

const draftBeside = (target: string): string => join(dirname(target), `.chd-write-${randomUUID()}`)

async function renameInto(draft: string, target: string): Promise<void> {
  for (const wait of RETRY_AFTER_MS) {
    try {
      return await rename(draft, target)
    } catch (error) {
      if (!refused(error)) throw error
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }
  await rename(draft, target)
}

async function replace(path: string, content: string): Promise<void> {
  // Through a symbolic link, so that the link stays and what it points at is replaced.
  const target = await realpath(path).catch(() => path)
  const before = await stat(target).catch(() => null)
  // A rename would replace a write-protected file without asking it.
  if (before) await access(target, constants.W_OK)
  const draft = draftBeside(target)
  try {
    await writeFile(draft, content, { encoding: 'utf-8', flush: true })
    if (before) await chmod(draft, before.mode)
    await renameInto(draft, target)
  } catch (error) {
    if (!refused(error)) throw error
    await writeFile(target, content, { encoding: 'utf-8', flush: true })
  } finally {
    await rm(draft, { force: true })
  }
}

// One write of a file at a time: Windows refuses a rename onto a file that another is putting there.
const writing = new Map<string, Promise<unknown>>()

export function writeWhole(path: string, content: string): Promise<void> {
  const next = (writing.get(path) ?? Promise.resolve()).then(() => replace(path, content))
  writing.set(
    path,
    next.catch(() => {})
  )
  return next
}

// For the one write that cannot wait: the app is closing. No retries.
export function writeWholeSync(path: string, content: string): void {
  let target = path
  try {
    target = realpathSync(path)
  } catch {
    // Not there yet.
  }
  const before = statSync(target, { throwIfNoEntry: false })
  if (before) accessSync(target, constants.W_OK)
  const draft = draftBeside(target)
  try {
    writeFileSync(draft, content, { encoding: 'utf-8', flush: true, mode: before?.mode })
    renameSync(draft, target)
  } catch (error) {
    if (!refused(error)) throw error
    writeFileSync(target, content, { encoding: 'utf-8', flush: true })
  } finally {
    rmSync(draft, { force: true })
  }
}
