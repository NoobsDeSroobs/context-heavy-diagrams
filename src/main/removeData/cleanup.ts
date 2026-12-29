import { lstat, readlink } from 'fs/promises'
import { join, resolve } from 'path'

// Only the folder the app makes itself is ever removed whole. With --user-data-dir it may be any
// folder, one holding the person's own files included.
export function isOwnDataFolder(folder: string, appData: string, name: string): boolean {
  return name !== '' && resolve(folder) === resolve(join(appData, name))
}

// The link the app made, or null: a chd of the person's own, or one leading elsewhere, stays.
export async function ownChdLink(
  link: string,
  launcher: string | undefined
): Promise<string | null> {
  if (launcher === undefined) return null
  try {
    if (!(await lstat(link)).isSymbolicLink()) return null
    return (await readlink(link)) === launcher ? link : null
  } catch {
    return null
  }
}

// Waits for the app to end, then removes the folder. Gives up, removing nothing, if the app is still
// running after a minute.
const NODE_SCRIPT = `
const { rmSync } = require('fs')
const [pid, folder] = process.argv.slice(1)
const started = Date.now()
const running = () => { try { process.kill(Number(pid), 0); return true } catch (error) { return error.code === 'EPERM' } }
const wait = () => {
  if (!running()) {
    setTimeout(() => rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }), 1000)
  } else if (Date.now() - started < 60000) setTimeout(wait, 200)
}
wait()
`

const SH_SCRIPT = `
i=0
while kill -0 "$1" 2>/dev/null; do
  i=$((i + 1))
  [ "$i" -gt 300 ] && exit 1
  sleep 0.2
done
sleep 1
rm -rf -- "$2"
`

export interface Remover {
  command: string
  args: string[]
  env: NodeJS.ProcessEnv
}

// The process that outlives the app: the app holds files in its folder open, and writes some while
// quitting. Windows has no shell to rely on, so the app's own executable runs as Node. Elsewhere sh
// does, which an AppImage needs: its executable is gone once the app has ended. The pid and the folder
// are arguments, never part of the script.
export function remover(
  platform: NodeJS.Platform,
  execPath: string,
  env: NodeJS.ProcessEnv,
  pid: number,
  folder: string
): Remover {
  return platform === 'win32'
    ? {
        command: execPath,
        args: ['-e', NODE_SCRIPT, String(pid), folder],
        env: { ...env, ELECTRON_RUN_AS_NODE: '1' }
      }
    : { command: '/bin/sh', args: ['-c', SH_SCRIPT, 'sh', String(pid), folder], env }
}
