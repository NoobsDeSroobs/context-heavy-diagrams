import { app, ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from 'electron'
import { mkdir, writeFile } from 'fs/promises'
import { join } from 'path'
import { firstStartQuestions, type FirstStartQuestion } from '@shared/firstStart/questions'
import { installedCliPath } from '../ai/ai'
import { log, reasonOf } from '../log/log'
import { updatePreferences } from '../preferences/appPreferences'
import { chdLinkPath, isTaken, linkChd } from './chdLink'

// An empty file per answered question. Closing the window without answering asks again next start.
function answeredFile(question: FirstStartQuestion): string {
  return join(app.getPath('userData'), `asked-${question}`)
}

// The window that was asked, and what it has not answered yet. Only its answers count.
let asked: { window: BrowserWindow; questions: Set<FirstStartQuestion> } | null = null

export async function offerFirstStartQuestions(win: BrowserWindow): Promise<void> {
  // A launch for automated driving has nobody to answer the question.
  if (app.commandLine.hasSwitch('remote-debugging-port')) return
  const answered: FirstStartQuestion[] = []
  for (const question of ['ai', 'chd'] as const) {
    if (await isTaken(answeredFile(question))) answered.push(question)
  }
  const questions = firstStartQuestions({
    platform: process.platform,
    answered,
    chdLauncher: installedCliPath(),
    chdLinkTaken: await isTaken(chdLinkPath(app.getPath('home')))
  })
  if (questions.length === 0 || win.isDestroyed()) return
  asked = { window: win, questions: new Set(questions) }
  win.webContents.send('firstStart:ask', questions)
}

// Returns what to tell the person, if anything. The renderer sends no path: what is linked and where
// is decided here (ADR 0112).
async function answer(
  event: IpcMainInvokeEvent,
  question: unknown,
  accept: unknown
): Promise<string | null> {
  if (!asked || asked.window.isDestroyed() || event.sender !== asked.window.webContents) return null
  if (question !== 'ai' && question !== 'chd') return null
  if (!asked.questions.delete(question)) return null
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(answeredFile(question), '', 'utf-8')
  if (question === 'ai') {
    await updatePreferences({ aiFeaturesEnabled: accept === true })
    return null
  }
  const launcher = installedCliPath()
  if (accept !== true || launcher === undefined) return null
  try {
    return await linkChd(launcher, app.getPath('home'), process.env.PATH)
  } catch (error) {
    log.warn(
      `chd could not be added to the PATH: ${reasonOf(error)}`,
      'Check that ~/.local/bin is writable, or link the chd file of the app there yourself.'
    )
    return `chd was not added: ${reasonOf(error)}`
  }
}

export function registerFirstStartHandlers(): void {
  ipcMain.handle('firstStart:answer', answer)
}
