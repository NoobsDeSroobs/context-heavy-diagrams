import { app, BrowserWindow, ipcMain } from 'electron'
import { createLogBuffer, type LogLevel } from '@shared/log/logBuffer'

// The app's debug log (Help -> Debug log). One buffer for the whole process, in memory only: it is
// never written to a file or sent anywhere, and it is gone when the app closes. Everything that
// goes in is scrubbed by the buffer first (src/shared/log/scrub.ts). Every entry should carry a
// hint saying what a person can do about it; leave it out only when there is nothing to do.
const buffer = createLogBuffer()

function record(level: LogLevel, source: 'main' | 'window', message: string, hint?: string): void {
  const entry = buffer.add(level, source, message, hint)
  if (!entry) return
  // The development terminal still gets the plain message; a packaged build has no console to write to.
  if (!app.isPackaged) console[level === 'error' ? 'error' : 'warn'](`[${source}] ${message}`)
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('log:entry', entry)
  }
}

export const log = {
  warn: (message: string, hint?: string): void => record('warn', 'main', message, hint),
  error: (message: string, hint?: string): void => record('error', 'main', message, hint)
}

// The reason of a failure, without its stack. A parse error is reduced to a fixed phrase: Node
// quotes the start of the text it could not parse, and that text can be a diagram's own content.
export const reasonOf = (error: unknown): string =>
  error instanceof SyntaxError
    ? 'the text could not be parsed'
    : error instanceof Error
      ? error.message
      : String(error)

const MAX_REPORTED = 4000

export function registerLogHandlers(): void {
  ipcMain.handle('log:list', () => buffer.entries())
  ipcMain.handle('log:clear', () => {
    buffer.clear()
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) win.webContents.send('log:cleared')
    }
  })
  // From the page: its uncaught errors and its console warnings and errors. One way only.
  ipcMain.on('log:report', (_event, level: unknown, message: unknown, hint: unknown) => {
    if (level !== 'warn' && level !== 'error') return
    if (typeof message !== 'string') return
    record(
      level,
      'window',
      message.slice(0, MAX_REPORTED),
      typeof hint === 'string' ? hint.slice(0, MAX_REPORTED) : undefined
    )
  })
}

// What goes wrong outside any request a person made: an uncaught error, a window that crashed or
// hangs, a helper process that exited.
export function watchProcessFailures(): void {
  // The monitor variant observes: the default handling (Electron's error dialog) stays as it is.
  process.on('uncaughtExceptionMonitor', (error) =>
    log.error(
      `The app hit an unexpected error: ${reasonOf(error)}`,
      'Save your work, then close and reopen the app. If it happens again, copy this log into a bug report.'
    )
  )
  process.on('unhandledRejection', (reason) =>
    log.error(
      `Something in the app failed without being handled: ${reasonOf(reason)}`,
      'Try the action again. If it keeps failing, copy this log into a bug report.'
    )
  )
  app.on('render-process-gone', (_event, _contents, details) =>
    log.error(
      `A window stopped working (${details.reason}).`,
      'Reopen the diagram. If the app saved recovery data for it, it offers to restore it.'
    )
  )
  // Every page's own warnings and errors, uncaught ones included, which the page writes to its console:
  // read here, in main, so the compare and icon pack windows are covered too and nothing has to be
  // installed in a page. A request the offline guard cancelled is logged where it is cancelled.
  app.on('web-contents-created', (_event, contents) =>
    contents.on('console-message', (event) => {
      if (event.level !== 'warning' && event.level !== 'error') return
      if (event.message.includes('ERR_BLOCKED_BY_CLIENT')) return
      // DevTools' own pages talk to the engine and complain about commands it lacks (Autofill.enable).
      if (event.sourceId?.startsWith('devtools://')) return
      const where = event.sourceId
        ? ` (${event.sourceId.split(/[\\/]/).pop()}:${event.lineNumber})`
        : ''
      record(
        event.level === 'error' ? 'error' : 'warn',
        'window',
        `${event.message}${where}`,
        'Try the action again. If the problem repeats, save your work, reopen the diagram and copy this log into a bug report.'
      )
    })
  )
  app.on('child-process-gone', (_event, details) =>
    log.warn(
      `A helper process of the app exited (${details.type}: ${details.reason}).`,
      'If drawing looks wrong, restart the app. A graphics driver update can help if this repeats.'
    )
  )
  app.on('browser-window-created', (_event, win) =>
    win.on('unresponsive', () =>
      log.warn(
        'A window is not responding.',
        'Give it a moment. A very large diagram can take a while; if it never recovers, close and reopen it.'
      )
    )
  )
}
