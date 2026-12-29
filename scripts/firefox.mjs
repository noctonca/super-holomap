// The web page in Firefox without a window, with a profile of its own that is thrown away, for
// browser_test.mjs and film.mjs.
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { readFileSync, readdirSync, statSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve, extname, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

export const wait = ms => new Promise(r => setTimeout(r, ms))

/**
 * Opens the page and runs `work` with it. GAME is a folder with one game or both; `shape` is "1100x760".
 * `before` is a function that the page runs before any of its own code. `films` has it take the large files with the
 * films and the music as well. Ends the process.
 */
export async function withPage({ game, shape, ratio = 2, limit = 50000, before, films = false }, work) {
  const page = join(dirname(fileURLToPath(import.meta.url)), '../build/page')
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.ttf': 'font/ttf' }
  const under = (dir, path = '') => readdirSync(dir).flatMap(n => statSync(join(dir, n)).isDirectory() ? under(join(dir, n), `${path}${n}/`) : [path + n])
  const names = under(game).filter(n => (films ? /\.(HQR|ILE|OBL|VOX|DOT|GOG|FLA|OGG|WAV|DAT|CUE|OPL)$/i : /^(?!.*VIDEO\.HQR$).*\.(HQR|ILE|OBL|VOX)$/i).test(n))
  const server = createServer((q, a) => {
    const path = decodeURIComponent(q.url.split('?')[0])
    const from = join(page, path === '/' ? 'index.html' : path)
    try { const data = readFileSync(from); a.writeHead(200, { 'content-type': TYPES[extname(from)] ?? 'application/octet-stream' }); a.end(data) } catch { a.writeHead(404); a.end() }
  }).listen(0, '127.0.0.1')
  await new Promise(r => server.once('listening', r))
  const url = `http://127.0.0.1:${server.address().port}/`

  const profile = mkdtempSync(join(tmpdir(), 'firefox-'))
  // Sounds play, but nobody hears them.
  writeFileSync(join(profile, 'user.js'), 'user_pref("media.volume_scale", "0.0");\n')
  const firefox = spawn(process.env.FIREFOX ?? '/Applications/Firefox.app/Contents/MacOS/firefox', ['--headless', '--no-remote', '--profile', profile, '--remote-debugging-port', '0', 'about:blank'])
  const end = code => { firefox.kill(); server.close(); setTimeout(() => { rmSync(profile, { recursive: true, force: true }); process.exit(code) }, 500) }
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
    const choose = async () => {
      // An input of our own gets the files where they are on the disk, as the page's does from a user, and
      // then they are told where they are in the folder.
      const { result } = await ask('script.evaluate', { expression: `document.body.appendChild(Object.assign(document.createElement('input'), { type: 'file', multiple: true }))`, target: { context }, awaitPromise: false })
      await ask('input.setFiles', { context, element: { sharedId: result.sharedId }, files: names.map(n => resolve(game, n)) })
      await run(`(() => {
        const own = document.body.lastChild, files = [...own.files];
        ${JSON.stringify(names)}.forEach((n, i) => Object.defineProperty(files[i], 'webkitRelativePath', { value: 'game/' + n }))
        own.remove()
        const input = document.getElementById('folder')
        Object.defineProperty(input, 'files', { value: files })
        input.dispatchEvent(new Event('change'))
      })()`)
      const began = Date.now()
      while (!(await run(`document.body.className === 'open'`)) && Date.now() - began < 20000) await wait(50)
      console.log(`open ${Date.now() - began} ms after the files were chosen; the page says "${await run(`document.getElementById('said').textContent`)}"`)
    }
    await work({ ask, run, context, choose })
  } catch (x) { console.log(String(x)); end(1); await wait(1000) }
  end(0)
}
