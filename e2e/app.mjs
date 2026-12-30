// Starts the built app (`out/`, so run `npx electron-vite build` first) and drives it with
// Playwright's Electron support. Playwright launches with a debugging port, which the app treats as
// automated: it asks none of its first-start questions.
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { _electron } from 'playwright-core'

const ROOT = resolve(import.meta.dirname, '..')

// `diagram` is written to a temporary folder and opened, with `files` (relative path to text) beside
// it; the app's own data goes there too, so nothing of the person running the test is read or
// changed. `close` removes the folder.
export async function launch(diagram, files = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'chd-e2e-'))
  const file = join(folder, 'test.chd')
  const remove = () => rm(folder, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 })

  let running
  try {
    await writeFile(file, JSON.stringify(diagram, null, 2))
    for (const [path, text] of Object.entries(files)) {
      await mkdir(dirname(join(folder, path)), { recursive: true })
      await writeFile(join(folder, path), text)
    }
    running = await start(folder, file)
  } catch (error) {
    await remove()
    throw error
  }

  const read = async () => JSON.parse(await readFile(file, 'utf-8'))
  const session = {
    folder,
    page: running.page,
    read,
    // Waits until the window says it has, or has not, something to save.
    unsaved: (wanted) =>
      session.page.waitForFunction((state) => document.title.startsWith('•') === state, wanted),
    // Saves and returns the diagram as written. Waiting for the unsaved mark first keeps a test
    // from pressing Save before the app has taken in the last change.
    save: async () => {
      await session.unsaved(true)
      await session.page.keyboard.press('ControlOrMeta+s')
      await session.unsaved(false)
      return read()
    },
    // Closes the app and opens the same file again.
    reopen: async () => {
      await running.stop()
      running = await start(folder, file)
      session.page = running.page
    },
    // A native dialog cannot be clicked, so the next save dialog answers with this path.
    saveDialogAnswers: (filePath) =>
      running.app.evaluate(({ dialog }, answer) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: answer })
      }, filePath),
    close: async () => {
      await running.stop()
      await remove()
    }
  }
  return session
}

async function start(folder, file) {
  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const app = await _electron.launch({
    args: [ROOT, file, `--user-data-dir=${join(folder, 'data')}`],
    env
  })
  const closed = new Promise((done) => app.once('close', done))
  // Exits from the inside, without the question about unsaved changes. Killing `app.process()` is
  // not enough: on Windows it is a shell around the app, and the app would stay open.
  const stop = async () => {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {})
    await closed
  }
  try {
    return { app, stop, page: await app.firstWindow() }
  } catch (error) {
    await stop()
    throw error
  }
}

export const entity = (id, label, x, data = {}) => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  size: { width: 140, height: 60 },
  zIndex: 40,
  data: { label, ...data }
})
