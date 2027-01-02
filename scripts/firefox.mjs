// The web page in Firefox without a window, with a profile of its own that is thrown away, for
// browser_test.mjs and film.mjs.
import { spawn } from 'node:child_process'
import { readdirSync, statSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { served, opened, wait } from './served.mjs'

export { wait }

const KEYS = { Enter: '\uE007', Escape: '\uE00C', Right: '\uE014', Left: '\uE012', Down: '\uE015', Home: '\uE011', Space: ' ', Up: '\uE013', Tab: '\uE004', PageDown: '\uE00F' }

/**
 * Opens the page and runs `work` with it. GAME is a folder with one game or both; `shape` is "1100x760".
 * `before` is a function that the page runs before any of its own code. `films` has it take the large files with the
 * films and the music as well. Ends the process.
 */
export async function withPage({ game, shape, ratio = 2, limit = 50000, before, films = false }, work) {
  const under = (dir, path = '') => readdirSync(dir).flatMap(n => statSync(join(dir, n)).isDirectory() ? under(join(dir, n), `${path}${n}/`) : [path + n])
  const wanted = from => under(from).filter(n => (films ? /\.(HQR|ILE|OBL|VOX|DOT|GOG|FLA|OGG|WAV|DAT|CUE|OPL|BIN|ISO|IMG)$/i : /^(?!.*VIDEO\.HQR$).*\.(HQR|ILE|OBL|VOX)$/i).test(n))
  const { url, close } = await served()

  const profile = mkdtempSync(join(tmpdir(), 'firefox-'))
  // Sounds play, but nobody hears them.
  writeFileSync(join(profile, 'user.js'), 'user_pref("media.volume_scale", "0.0");\n')
  const firefox = spawn(process.env.FIREFOX ?? '/Applications/Firefox.app/Contents/MacOS/firefox', ['--headless', '--no-remote', '--profile', profile, '--remote-debugging-port', '0', 'about:blank'])
  const end = code => { firefox.kill(); close(); setTimeout(() => { rmSync(profile, { recursive: true, force: true }); process.exit(code) }, 500) }
  setTimeout(() => { console.log('took too long'); end(1) }, limit)
  const address = await new Promise(r => { let all = ''; firefox.stderr.on('data', d => { all += d; const m = /listening on (ws:\S+)/.exec(all); if (m) r(m[1]) }) })
  const socket = new WebSocket(`${address}/session`)
  await new Promise(r => socket.addEventListener('open', r))
  let count = 0
  const waiting = new Map()
  socket.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data)
    if (m.type === 'event') { if (m.method === 'log.entryAdded') console.log('page says:', m.params.text, m.params.stackTrace?.callFrames?.[0]?.url ?? ''); return }
    waiting.get(m.id)?.(m)
  })
  const ask = async (method, params) => {
    const id = ++count
    socket.send(JSON.stringify({ id, method, params }))
    const m = await new Promise(r => waiting.set(id, r))
    if (m.type === 'error') throw Error(`${method}: ${m.message}`)
    return m.result
  }
  try {
    await ask('session.new', { capabilities: {} })
    await ask('session.subscribe', { events: ['log.entryAdded'] })
    const { contexts: [{ context }] } = await ask('browsingContext.getTree', {})
    const [width, height] = shape.split('x').map(Number)
    await ask('browsingContext.setViewport', { context, viewport: { width, height }, devicePixelRatio: ratio })
    if (before) await ask('script.addPreloadScript', { functionDeclaration: String(before) })
    await ask('browsingContext.navigate', { context, url, wait: 'complete' })
    const run = async expression => {
      const { result, exceptionDetails } = await ask('script.evaluate', { expression, target: { context }, awaitPromise: true })
      if (exceptionDetails) throw Error(exceptionDetails.text)
      return result.value
    }
    // `folder` is what the user's folder is called.
    const choose = async (from = game, folder = 'game') => {
      const names = wanted(from)
      // An input of our own gets the files where they are on the disk, as the page's does from a user, and
      // then they are told where they are in the folder.
      const { result } = await ask('script.evaluate', { expression: `document.body.appendChild(Object.assign(document.createElement('input'), { type: 'file', multiple: true }))`, target: { context }, awaitPromise: false })
      await ask('input.setFiles', { context, element: { sharedId: result.sharedId }, files: names.map(n => resolve(from, n)) })
      await run(`(() => {
        const own = document.body.lastChild, files = [...own.files];
        ${JSON.stringify(names)}.forEach((n, i) => Object.defineProperty(files[i], 'webkitRelativePath', { value: '${folder}/' + n }))
        own.remove()
        const input = document.getElementById('folder')
        Object.defineProperty(input, 'files', { value: files, configurable: true })
        input.dispatchEvent(new Event('change'))
      })()`)
      await opened(run)
    }
    const act = (type, id, actions) => ask('input.performActions', { context, actions: [{ type, id, actions }] })
    const press = name => { const value = KEYS[name] ?? name; return act('key', 'k', [{ type: 'keyDown', value }, { type: 'keyUp', value }]) }
    const picture = async () => Buffer.from((await ask('browsingContext.captureScreenshot', { context })).data, 'base64')
    const drag = (from, to) => act('pointer', 'm', [
      { type: 'pointerMove', x: from[0], y: from[1] }, { type: 'pointerDown', button: 0 },
      ...Array.from({ length: 10 }, (_, i) => ({ type: 'pointerMove', duration: 16, x: Math.round(from[0] + (to[0] - from[0]) * (i + 1) / 10), y: Math.round(from[1] + (to[1] - from[1]) * (i + 1) / 10) })),
      { type: 'pointerUp', button: 0 },
    ])
    await work({ ask, run, context, choose, press, picture, drag })
  } catch (x) { console.log(String(x)); end(1); await wait(1000) }
  end(0)
}
