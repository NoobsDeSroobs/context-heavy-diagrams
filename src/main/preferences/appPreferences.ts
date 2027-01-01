import { app, BrowserWindow, ipcMain } from 'electron'
import { readFileSync } from 'fs'
import { access, mkdir, readFile } from 'fs/promises'
import { dirname, join } from 'path'
import {
  DEFAULT_PREFERENCES,
  normalizePreferences,
  type AppPreferences
} from '@shared/preferences/preferences'
import { parseInstallOptions } from '@shared/ai/installOptions'
import { firstRunPreferences } from '@shared/firstStart/questions'
import { log, reasonOf } from '../log/log'
import { writeWhole, writeWholeSync } from '../writeWhole'

// Real per-OS preferences file — replaces the renderer's
// former localStorage-only storage with a file under this OS's
// own conventional per-user app-data location, resolved automatically by
// Electron's own app.getPath('userData'). The on-disk name stays
// `settings.json` despite the "Settings" -> "Preferences" rename — it's what existing installs already have, and renaming it would
// mean a migration for a file no user ever sees.
function preferencesFile(): string {
  return join(app.getPath('userData'), 'settings.json')
}

// Returns null when the file doesn't exist yet — the caller (the
// renderer's usePreferences hook) is the one place that can still reach the
// old localStorage value to migrate from, so it needs to tell "genuinely
// nothing saved yet" apart from "saved, and happens to equal defaults."
export async function readPreferences(): Promise<AppPreferences | null> {
  try {
    const raw = await readFile(preferencesFile(), 'utf-8')
    // Normalize, not a bare parse — fills in defaults for fields an older
    // stored blob predates (same "absent means default" reasoning as the
    // chd format, ADR 0029) and runs the stylePalette migration.
    return normalizePreferences(JSON.parse(raw) as Partial<AppPreferences>)
  } catch (error) {
    // No file yet is the normal first run; anything else means the settings were not loaded.
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      log.warn(
        `The preferences could not be read, so the defaults are in use: ${reasonOf(error)}`,
        'Set your preferences again in the Preferences panel; saving there writes a fresh file.'
      )
    }
    return null
  }
}

// The initial settings file. On Windows it holds what was chosen in the installer, which writes
// install-options.json next to the executable; elsewhere it keeps the AI menu off until the app's
// own first-start question is answered. Strictly first-run — if a settings file already exists (an
// upgrade, a reinstall, a user who has since changed Preferences) nothing is written, so the
// Preferences panel stays the only source of truth. Skipped when not packaged: a dev run has no
// installer and its execPath is Electron's own binary.
export async function seedPreferencesFromInstallOptions(): Promise<void> {
  // A launch for automated driving is asked nothing, so it keeps the defaults.
  if (!app.isPackaged || app.commandLine.hasSwitch('remote-debugging-port')) return
  try {
    await access(preferencesFile())
    return
  } catch {
    // No settings file yet — fall through and look for installer options.
  }
  let installOptions: Partial<AppPreferences> = {}
  try {
    const raw = await readFile(join(dirname(process.execPath), 'install-options.json'), 'utf-8')
    installOptions = parseInstallOptions(raw)
  } catch {
    // No installer options (portable run, AppImage, Linux/macOS).
  }
  const options = firstRunPreferences(installOptions, process.platform)
  if (Object.keys(options).length === 0) return
  try {
    await mkdir(app.getPath('userData'), { recursive: true })
    await writeWhole(preferencesFile(), JSON.stringify(options))
  } catch (error) {
    log.warn(
      `The first-run preferences could not be written: ${reasonOf(error)}`,
      'Check that the preferences folder of the app is writable. The app works without it.'
    )
  }
}

// Main-side partial update, not an IPC handler — for preference fields main
// itself needs to write outside of any renderer-initiated save
// (lastOpenedDirectory: set whenever a dialog picks/loads a path,
// never something the renderer directly edits). Broadcasts to every
// window the same way preferences:write does, so any open renderer's own
// AppPreferences state stays in sync too — no sender to exclude here since
// this isn't triggered by a renderer event.
export async function updatePreferences(patch: Partial<AppPreferences>): Promise<void> {
  const current = (await readPreferences()) ?? DEFAULT_PREFERENCES
  const next = { ...current, ...patch }
  await writeWhole(preferencesFile(), JSON.stringify(next))
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send('preferences:changed', next)
  }
}

// Like updatePreferences, but synchronous and with no broadcast: for the one write made while the app
// is closing its last window, which an async write could lose when the process exits. Nothing is left
// to tell, and a failed write only means the next window opens as it would have.
export function updatePreferencesSync(patch: Partial<AppPreferences>): void {
  try {
    let current = DEFAULT_PREFERENCES
    try {
      current = normalizePreferences(
        JSON.parse(readFileSync(preferencesFile(), 'utf-8')) as Partial<AppPreferences>
      )
    } catch {
      // No file yet, or one that does not parse: start from the defaults, as updatePreferences does.
    }
    writeWholeSync(preferencesFile(), JSON.stringify({ ...current, ...patch }))
  } catch (error) {
    // Not writable: nothing to do at this point but say so.
    log.warn(
      `The window size could not be remembered: ${reasonOf(error)}`,
      'Check that the preferences folder of the app is writable. The app works without it.'
    )
  }
}

export function registerPreferencesHandlers(): void {
  ipcMain.handle('preferences:read', async () => readPreferences())

  ipcMain.handle('preferences:write', async (event, preferences: AppPreferences) => {
    await writeWhole(preferencesFile(), JSON.stringify(preferences))
    // Every *other* window needs to pick up the change — the sender
    // already has it in its own React state, this replaces the
    // `storage` event's free cross-window sync that a shared localStorage
    // key used to provide.
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.webContents.id !== event.sender.id)
        win.webContents.send('preferences:changed', preferences)
    }
  })
}
