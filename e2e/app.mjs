// Starts the built app (`out/`, so run `npx electron-vite build` first) and drives it with
// Playwright's Electron support. Playwright launches with a debugging port, which the app treats as
// automated: it asks none of its first-start questions.
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron } from 'playwright-core'

const ROOT = resolve(import.meta.dirname, '..')

// `diagram` is written to a temporary folder and opened; the app's own data goes there too, so
// nothing of the person running the test is read or changed.
export async function launch(diagram) {
  const folder = await mkdtemp(join(tmpdir(), 'chd-e2e-'))
  const file = join(folder, 'test.chd')
  await writeFile(file, JSON.stringify(diagram, null, 2))
  const remove = () => rm(folder, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 })

  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  let app
  try {
    app = await _electron.launch({
      args: [ROOT, file, `--user-data-dir=${join(folder, 'data')}`],
      env
    })
  } catch (error) {
    await remove()
    throw error
  }
  const closed = new Promise((done) => app.once('close', done))
  // Exits from the inside, without the question about unsaved changes. Killing `app.process()` is
  // not enough: on Windows it is a shell around the app, and the app would stay open.
  const close = async () => {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => {})
    await closed
    await remove()
  }
  let page
  try {
    page = await app.firstWindow()
  } catch (error) {
    await close()
    throw error
  }

  return {
    page,
    folder,
    read: async () => JSON.parse(await readFile(file, 'utf-8')),
    // Waits until the window says it has, or has not, something to save.
    unsaved: (wanted) =>
      page.waitForFunction((state) => document.title.startsWith('•') === state, wanted),
    // A native dialog cannot be clicked, so the next save dialog answers with this path.
    saveDialogAnswers: (filePath) =>
      app.evaluate(({ dialog }, answer) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: answer })
      }, filePath),
    close
  }
}
