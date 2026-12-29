// The NSIS compiler electron-builder downloads, for the tests of the installer's NSIS pieces.
// Such a test is skipped off Windows, and where NSIS is not cached yet (any `npm run build:win`
// fetches it).
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const cache = join(process.env.LOCALAPPDATA ?? '', 'electron-builder', 'Cache', 'nsis-3.0.4.1')

export const makensis = existsSync(cache)
  ? readdirSync(cache)
      .map((name) => join(cache, name, 'makensis.exe'))
      .find((file) => existsSync(file))
  : undefined

export const skip =
  process.platform !== 'win32' ? 'Windows only' : !makensis ? 'NSIS is not cached' : false
