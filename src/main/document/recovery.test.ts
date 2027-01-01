import { mkdtemp, readdir, readFile, rm, utimes, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyDiagram, serializeDiagram } from '@shared/diagram'
import { checkRecoveryForPath, runStartupOrphanScan, writeRecoverySnapshot } from './recovery'

const userData = vi.hoisted(() => ({ dir: '' }))
const asked = vi.hoisted(() => vi.fn())

vi.mock('electron', () => ({
  app: { getPath: () => userData.dir },
  dialog: { showMessageBox: asked },
  ipcMain: { handle: vi.fn() },
  BrowserWindow: class {}
}))
vi.mock('../log/log', () => ({ log: { warn: vi.fn() }, reasonOf: String }))

const folder = (): string => join(userData.dir, 'recovery')
const only = async (): Promise<{ name: string; noteDrafts: Record<string, string> }> => {
  const names = await readdir(folder())
  expect(names).toHaveLength(1)
  const envelope = JSON.parse(await readFile(join(folder(), names[0]), 'utf-8'))
  return { name: names[0], noteDrafts: envelope.noteDrafts }
}
const write = (note: string): Promise<void> =>
  writeRecoverySnapshot(null, 'session', createEmptyDiagram(), { a: note })

beforeEach(async () => {
  userData.dir = await mkdtemp(join(tmpdir(), 'chd-recovery-'))
  asked.mockReset().mockResolvedValue({ response: 1 })
})
afterEach(async () => {
  await rm(userData.dir, { recursive: true, force: true })
})

describe('the recovery snapshot', () => {
  it('replaces the last one and leaves nothing beside it', async () => {
    await write('first')
    await write('second')
    expect(await only()).toEqual({ name: 'session.json', noteDrafts: { a: 'second' } })
  })

  it('is left whole by two writes at once', async () => {
    await Promise.all([write('x'.repeat(100_000)), write('short')])
    const { noteDrafts } = await only()
    expect(['x'.repeat(100_000), 'short']).toContain(noteDrafts.a)
  })

  it('is what a start-up finds after a write was cut off, and the remains are cleared', async () => {
    await write('kept')
    await writeFile(join(folder(), 'session.json.cut.tmp'), '{"originalPath":null,"diag')
    await runStartupOrphanScan({} as never, () => ({}) as never)
    expect(asked).toHaveBeenCalledTimes(1)
    // Discarding the snapshot takes it away too.
    expect(await readdir(folder())).toEqual([])
  })
})

describe('the recovery snapshot of a saved diagram', () => {
  const file = (): string => join(userData.dir, 'd.chd')
  const snapshot = (): Promise<void> =>
    writeRecoverySnapshot(file(), 'session', createEmptyDiagram(), { a: 'unsaved' })
  // The file as written after the snapshot, whatever the clock's grain.
  const writtenLater = async (content: string): Promise<void> => {
    await writeFile(file(), content)
    const later = new Date(Date.now() + 60_000)
    await utimes(file(), later, later)
  }

  it('is passed over when the file opens and is newer', async () => {
    await snapshot()
    await writtenLater(serializeDiagram(createEmptyDiagram()))
    expect(await checkRecoveryForPath(file())).toBeNull()
  })

  it('is offered, whatever its age, when the file was cut off', async () => {
    await snapshot()
    await writtenLater(serializeDiagram(createEmptyDiagram()).slice(0, 20))
    const found = await checkRecoveryForPath(file())
    expect(found?.noteDrafts).toEqual({ a: 'unsaved' })
    expect(found?.unreadable?.stamp).toMatch(/:20$/)
  })

  it('is offered when the file is gone', async () => {
    await snapshot()
    expect((await checkRecoveryForPath(file()))?.unreadable?.stamp).toBeNull()
  })
})
