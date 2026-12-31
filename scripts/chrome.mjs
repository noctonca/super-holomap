// The web page in Chrome or a Chromium without a window, as firefox.mjs has it in Firefox. CHROME is the program, where it isn't
// one of those below. The folder is chosen as a user does: the browser itself goes through it.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir, homedir } from 'node:os'
import { served, opened, wait } from './served.mjs'

function program() {
  if (process.env.CHROME) return process.env.CHROME
  const own = join(homedir(), '.agent-browser/browsers')
  const some = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ...(existsSync(own) ? readdirSync(own).sort().reverse() : []).map(n => join(own, n, 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')),
  ]
  const found = some.find(existsSync)
  if (!found) throw Error('no Chrome found: set CHROME to one')
  return found
}

const KEYS = { Enter: ['Enter', 13, '\r'], Escape: ['Escape', 27], Right: ['ArrowRight', 39], Left: ['ArrowLeft', 37], Down: ['ArrowDown', 40], Up: ['ArrowUp', 38], Home: ['Home', 36], Tab: ['Tab', 9], PageDown: ['PageDown', 34], Space: [' ', 32, ' '] }

/** As in firefox.mjs. Ends the process. */
export async function withPage({ game, shape, ratio = 2, limit = 120000 }, work) {
  const { url, close } = await served()
  const profile = mkdtempSync(join(tmpdir(), 'chrome-'))
  const chrome = spawn(program(), ['--headless=new', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--disable-sync', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'])
  const end = code => { chrome.kill(); close(); setTimeout(() => { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); process.exit(code) }, 800) }
  setTimeout(() => { console.log('took too long'); end(1) }, limit)
  const address = await new Promise(r => { let all = ''; chrome.stderr.on('data', d => { all += d; const m = /listening on (ws:\S+)/.exec(all); if (m) r(m[1]) }) })
  const socket = new WebSocket(address)
  await new Promise(r => socket.addEventListener('open', r))
  let count = 0, session
  const waiting = new Map()
  socket.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data)
    if (m.method === 'Runtime.consoleAPICalled') console.log('page says:', m.params.args.map(a => a.value ?? a.description).join(' '))
    if (m.method === 'Runtime.exceptionThrown') console.log('page says:', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    waiting.get(m.id)?.(m)
  })
  const ask = async (method, params = {}) => {
    const id = ++count
    socket.send(JSON.stringify({ id, method, params, sessionId: session }))
    const m = await new Promise(r => waiting.set(id, r))
    if (m.error) throw Error(`${method}: ${m.error.message}`)
    return m.result
  }
  let code = 0
  try {
    const { targetId } = await ask('Target.createTarget', { url: 'about:blank' })
    session = (await ask('Target.attachToTarget', { targetId, flatten: true })).sessionId
    const [width, height] = shape.split('x').map(Number)
    await ask('Runtime.enable')
    await ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: ratio, mobile: false })
    await ask('Page.enable')
    await ask('Page.navigate', { url })
    const run = async expression => {
      const { result, exceptionDetails } = await ask('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
      return result.value
    }
    while (!(await run(`document.readyState === 'complete' && location.href !== 'about:blank'`))) await wait(50)
    const choose = async () => {
      const { result } = await ask('Runtime.evaluate', { expression: `document.getElementById('folder')` })
      await ask('DOM.setFileInputFiles', { objectId: result.objectId, files: [resolve(game)] })
      await opened(run)
    }
    const press = async name => {
      const [key, windowsVirtualKeyCode, text] = KEYS[name] ?? [name, name.toUpperCase().charCodeAt(0), name]
      await ask('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode, text })
      await ask('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode })
    }
    const picture = async () => Buffer.from((await ask('Page.captureScreenshot')).data, 'base64')
    const drag = async (from, to) => {
      const mouse = (type, [x, y], buttons) => ask('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' && !buttons ? 'none' : 'left', buttons, clickCount: 1 })
      await mouse('mouseMoved', from, 0)
      await mouse('mousePressed', from, 1)
      for (let i = 1; i <= 10; i++) { await mouse('mouseMoved', [0, 1].map(k => Math.round(from[k] + (to[k] - from[k]) * i / 10)), 1); await wait(16) }
      await mouse('mouseReleased', to, 0)
    }
    await work({ run, choose, press, picture, drag })
  } catch (x) { console.log(String(x)); code = 1 }
  end(code)
}
