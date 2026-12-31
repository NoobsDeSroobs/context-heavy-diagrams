import { ipcMain } from 'electron'
import { readFile } from 'fs/promises'
import type { Stamp } from '@shared/document/documentSave'
import { fileStamp } from '../document/fileStamp'
import { resolveLinkPath } from '../links/linkPaths'

// Reading notes. *Writing* (and renaming to follow a label) is part of
// the multi-file save in documentSaveExec.ts / diagram.ts (ADR 0040); the path
// a note belongs at is derived in @shared/notePaths.
// A note is edited and saved with LF line endings, whatever its file has: a text field gives no
// others, so text typed back to what it was would never match a file with CRLF.
const readText = async (path: string): Promise<string> =>
  (await readFile(path, 'utf-8')).replace(/\r\n/g, '\n')

export function registerNotesHandlers(): void {
  ipcMain.handle('notes:read', async (_event, diagramPath: string, relativePath: string) => {
    try {
      return await readText(resolveLinkPath(diagramPath, relativePath))
    } catch {
      return ''
    }
  })

  // Content plus the file's fingerprint, for a note being opened for editing.
  // Stamped BEFORE reading so a change in between is caught, not missed (see
  // diagram:openPath). The renderer keeps it as the note's baseline.
  ipcMain.handle(
    'notes:readWithStamp',
    async (
      _event,
      diagramPath: string,
      relativePath: string
    ): Promise<{ content: string; stamp: Stamp }> => {
      const path = resolveLinkPath(diagramPath, relativePath)
      const stamp = await fileStamp(path)
      try {
        return { content: await readText(path), stamp }
      } catch {
        return { content: '', stamp }
      }
    }
  )
}
