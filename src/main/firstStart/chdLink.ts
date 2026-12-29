import { lstat, mkdir, symlink } from 'fs/promises'
import { delimiter, dirname, join } from 'path'

// The person's own folder for commands, so no root is needed.
export function chdLinkPath(home: string): string {
  return join(home, '.local', 'bin', 'chd')
}

// lstat, so a link whose target is gone still counts: it is not ours to replace.
export async function isTaken(path: string): Promise<boolean> {
  return lstat(path).then(
    () => true,
    () => false
  )
}

// Links the launcher and says what the person has to do next. Never replaces anything: symlink fails
// when the name is taken.
export async function linkChd(
  launcher: string,
  home: string,
  searchPath: string | undefined
): Promise<string> {
  const link = chdLinkPath(home)
  await mkdir(dirname(link), { recursive: true })
  await symlink(launcher, link)
  // Many systems add the folder to the PATH at login, and only if it exists by then.
  return (searchPath ?? '').split(delimiter).includes(dirname(link))
    ? 'chd was added. Open a new terminal and type chd.'
    : 'chd was added. Log out and in again before you use it: a new terminal is not enough. If it is still not found, add ~/.local/bin to your PATH.'
}
