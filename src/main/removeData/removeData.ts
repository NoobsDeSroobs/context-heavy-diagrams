import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { spawn } from 'child_process'
import { unlink } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import type { RemovalSummary } from '@shared/removeData/summary'
import { installedCliPath } from '../ai/ai'
import { chdLinkPath, isTaken } from '../firstStart/chdLink'
import { log, reasonOf } from '../log/log'
import { approveClose } from '../windows'
import { isOwnDataFolder, ownChdLink, remover } from './cleanup'

function installKind(): RemovalSummary['install'] {
  if (process.platform === 'win32') return 'windows'
  if (process.platform === 'darwin') return 'macos'
  if (process.env.APPIMAGE) return 'appimage'
  return process.env.SNAP ? 'snap' : 'deb'
}

async function leftovers(): Promise<string[]> {
  if (process.platform !== 'darwin') return []
  const library = join(app.getPath('home'), 'Library')
  const paths = [
    join(library, 'Preferences', 'com.contextheavydiagrams.app.plist'),
    join(library, 'Saved Application State', 'com.contextheavydiagrams.app.savedState')
  ]
  const found = await Promise.all(paths.map(isTaken))
  return paths.filter((_, index) => found[index])
}

async function describe(): Promise<RemovalSummary> {
  const dataFolder = app.getPath('userData')
  return {
    dataFolder,
    blocked: !isOwnDataFolder(dataFolder, app.getPath('appData'), app.getName())
      ? 'moved-folder'
      : BrowserWindow.getAllWindows().length > 1
        ? 'other-windows'
        : null,
    chdLink:
      process.platform === 'linux'
        ? await ownChdLink(chdLinkPath(app.getPath('home')), installedCliPath())
        : null,
    install: installKind(),
    leftovers: await leftovers()
  }
}

// Closes the app and removes what it keeps. The renderer only offers this with nothing unsaved, and it
// is refused with any other window open, so no close prompt can stop the quit half way: the removal is
// only arranged for a quit that will happen.
async function run(event: IpcMainInvokeEvent): Promise<RemovalSummary> {
  const summary = await describe()
  const win = BrowserWindow.fromWebContents(event.sender)
  if (!win || summary.blocked) return summary
  if (summary.chdLink) {
    await unlink(summary.chdLink).catch((error) =>
      log.warn(
        `The chd link could not be removed: ${reasonOf(error)}`,
        `Delete ${summary.chdLink} yourself.`
      )
    )
  }
  app.once('will-quit', () => {
    const { command, args, env } = remover(
      process.platform,
      process.execPath,
      process.env,
      process.pid,
      summary.dataFolder
    )
    // Not from inside the folder: Windows will not remove a folder a process is standing in.
    spawn(command, args, { env, cwd: tmpdir(), detached: true, stdio: 'ignore' }).unref()
  })
  approveClose(win)
  app.quit()
  return summary
}

export function registerRemoveDataHandlers(): void {
  ipcMain.handle('removeData:describe', describe)
  ipcMain.handle('removeData:run', run)
}
