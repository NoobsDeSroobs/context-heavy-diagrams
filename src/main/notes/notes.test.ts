import { mkdtemp, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { expect, it, vi } from 'vitest'
import { registerNotesHandlers } from './notes'

type Handler = (event: null, diagramPath: string, relativePath: string) => Promise<unknown>

const handlers = vi.hoisted(() => new Map<string, unknown>())

vi.mock('electron', () => ({
  ipcMain: { handle: (name: string, handler: unknown) => handlers.set(name, handler) }
}))

it('reads a note with CRLF line endings as LF', async () => {
  registerNotesHandlers()
  const folder = await mkdtemp(join(tmpdir(), 'chd-notes-'))
  await writeFile(join(folder, 'a.md'), 'one\r\ntwo\r\n')
  const read = (name: string): Promise<unknown> =>
    (handlers.get(name) as Handler)(null, join(folder, 'd.chd'), 'a.md')

  expect(await read('notes:read')).toBe('one\ntwo\n')
  expect(await read('notes:readWithStamp')).toMatchObject({ content: 'one\ntwo\n' })
  await rm(folder, { recursive: true, force: true })
})
