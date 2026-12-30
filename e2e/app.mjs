// Starts the built app (`out/`, so run `npx electron-vite build` first) and drives it over the
// Chrome DevTools protocol, with no dependency beyond Electron. The app treats a launch with a
// debugging port as automated and asks none of its first-start questions.
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import electron from 'electron'

const ROOT = resolve(import.meta.dirname, '..')
const CTRL = 2
const SHIFT = 8

// Polls until `probe` returns something truthy, and returns it.
export async function until(probe, what, timeout = 15000) {
  const end = Date.now() + timeout
  for (;;) {
    const found = await probe()
    if (found) return found
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`)
    await new Promise((done) => setTimeout(done, 100))
  }
}

async function connect(url) {
  const socket = new WebSocket(url)
  await new Promise((done, fail) => {
    socket.addEventListener('open', done, { once: true })
    socket.addEventListener('error', fail, { once: true })
  })
  const waiting = new Map()
  let last = 0
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    const call = waiting.get(message.id)
    if (!call) return
    waiting.delete(message.id)
    if (message.error) call.fail(new Error(message.error.message))
    else call.done(message.result)
  })
  const send = (method, params = {}) =>
    new Promise((done, fail) => {
      last += 1
      waiting.set(last, { done, fail })
      socket.send(JSON.stringify({ id: last, method, params }))
    })
  return { send, close: () => socket.close() }
}

// `diagram` is written to a temporary folder and opened; the app's own data goes there too, so
// nothing of the person running the test is read or changed.
export async function launch(diagram) {
  const folder = await mkdtemp(join(tmpdir(), 'chd-e2e-'))
  const file = join(folder, 'test.chd')
  await writeFile(file, JSON.stringify(diagram, null, 2))

  const env = { ...process.env }
  delete env.ELECTRON_RUN_AS_NODE
  const args = [ROOT, file, `--user-data-dir=${join(folder, 'data')}`, '--remote-debugging-port=0']
  // CI runners do not allow the sandbox of an app that is not installed.
  if (process.platform === 'linux') args.push('--no-sandbox')
  const app = spawn(electron, args, { env, stdio: ['ignore', 'ignore', 'pipe'] })
  let output = ''
  app.stderr.on('data', (chunk) => (output += chunk))

  const close = async (cdp) => {
    cdp?.close()
    const gone = new Promise((done) => app.once('exit', done))
    if (app.exitCode === null && app.kill()) await gone
    await rm(folder, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 })
  }

  let cdp
  try {
    const port = await until(
      () => /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/.exec(output)?.[1],
      `the debugging port\n${output}`
    )
    const page = await until(async () => {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`)
      return (await response.json()).find((t) => t.type === 'page' && t.url.includes('index.html'))
    }, 'the editor window')
    cdp = await connect(page.webSocketDebuggerUrl)
  } catch (error) {
    await close(cdp)
    throw error
  }

  const evaluate = async (expression) => {
    const { result } = await cdp.send('Runtime.evaluate', { expression, returnByValue: true })
    return result.value
  }

  const mouse = (type, x, y, extra = {}) =>
    cdp.send('Input.dispatchMouseEvent', { type, x, y, ...extra })

  return {
    evaluate,
    read: async () => JSON.parse(await readFile(file, 'utf-8')),
    // Waits until the window says it has, or has not, something to save.
    unsaved: (wanted) =>
      until(
        async () => (await evaluate(`document.title.startsWith('•')`)) === wanted,
        wanted ? 'a change to save' : 'the save to finish'
      ),
    // The middle of the element the selector finds, once it has stopped moving.
    async centre(selector) {
      let previous
      return until(async () => {
        const now = await evaluate(`(() => {
          const r = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect()
          return r && r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
        })()`)
        const still = now && previous && now.x === previous.x && now.y === previous.y
        previous = now
        return still ? now : null
      }, selector)
    },
    async drag(from, dx, dy) {
      const held = { button: 'left', buttons: 1 }
      await mouse('mouseMoved', from.x, from.y)
      await mouse('mousePressed', from.x, from.y, { ...held, clickCount: 1 })
      for (let step = 1; step <= 10; step += 1) {
        await mouse('mouseMoved', from.x + (dx * step) / 10, from.y + (dy * step) / 10, held)
      }
      await mouse('mouseReleased', from.x + dx, from.y + dy, { button: 'left', clickCount: 1 })
    },
    // Ctrl with a letter, and Shift if asked.
    async press(letter, { shift = false } = {}) {
      const key = {
        key: shift ? letter.toUpperCase() : letter,
        code: `Key${letter.toUpperCase()}`,
        windowsVirtualKeyCode: letter.toUpperCase().charCodeAt(0),
        modifiers: shift ? CTRL | SHIFT : CTRL
      }
      await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...key })
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key })
    },
    close: () => close(cdp)
  }
}
