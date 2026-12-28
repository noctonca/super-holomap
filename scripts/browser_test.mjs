// Opens the web page in Firefox without a window, gives it a game's files, presses keys and saves what
// is on screen. Usage: browser_test.mjs OUT_DIR GAME_DIR WIDTHxHEIGHT [KEY...]
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { readFileSync, readdirSync, statSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, extname, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const [out, game, shape, ...keys] = process.argv.slice(2)
const page = join(dirname(fileURLToPath(import.meta.url)), '../build/page')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.ttf': 'font/ttf' }
const under = (dir, path = '') => readdirSync(dir).flatMap(n => statSync(join(dir, n)).isDirectory() ? under(join(dir, n), `${path}${n}/`) : [path + n])
const names = under(game).filter(n => /\.(HQR|ILE|OBL|VOX)$/i.test(n))
const server = createServer((q, a) => {
  const path = decodeURIComponent(q.url.split('?')[0])
  const from = path.startsWith('/game/') ? join(game, path.slice(6)) : join(page, path === '/' ? 'index.html' : path)
  try { const data = readFileSync(from); a.writeHead(200, { 'content-type': TYPES[extname(from)] ?? 'application/octet-stream' }); a.end(data) } catch { a.writeHead(404); a.end() }
}).listen(0, '127.0.0.1')
await new Promise(r => server.once('listening', r))
const url = `http://127.0.0.1:${server.address().port}/`

const profile = mkdtempSync(join(tmpdir(), 'firefox-'))
const firefox = spawn(process.env.FIREFOX ?? '/Applications/Firefox.app/Contents/MacOS/firefox', ['--headless', '--no-remote', '--profile', profile, '--remote-debugging-port', '0', 'about:blank'])
const end = code => { firefox.kill(); server.close(); setTimeout(() => { rmSync(profile, { recursive: true, force: true }); process.exit(code) }, 500) }
setTimeout(() => { console.log('took too long'); end(1) }, 50000)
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
const wait = ms => new Promise(r => setTimeout(r, ms))
try {
  await ask('session.new', { capabilities: {} })
  await ask('session.subscribe', { events: ['log.entryAdded'] })
  const { contexts: [{ context }] } = await ask('browsingContext.getTree', {})
  const [width, height] = shape.split('x').map(Number)
  await ask('browsingContext.setViewport', { context, viewport: { width, height }, devicePixelRatio: 2 })
  await ask('browsingContext.navigate', { context, url, wait: 'complete' })
  const run = async expression => {
    const { result, exceptionDetails } = await ask('script.evaluate', { expression, target: { context }, awaitPromise: true })
    if (exceptionDetails) throw Error(exceptionDetails.text)
    return result.value
  }
  const picture = async name => writeFileSync(join(out, `${name}.png`), Buffer.from((await ask('browsingContext.captureScreenshot', { context })).data, 'base64'))
  await picture('page-start')
  await run(`(async () => {
    const files = await Promise.all(${JSON.stringify(names)}.map(async n => {
      const file = new File([await (await fetch('/game/' + n)).blob()], n.split('/').at(-1))
      Object.defineProperty(file, 'webkitRelativePath', { value: 'game/' + n })
      return file
    }))
    const input = document.getElementById('folder')
    Object.defineProperty(input, 'files', { value: files })
    input.dispatchEvent(new Event('change'))
  })()`)
  const began = Date.now()
  while (!(await run(`document.body.className === 'open'`)) && Date.now() - began < 20000) await wait(50)
  console.log(`open ${Date.now() - began} ms after the files were chosen; the page says "${await run(`document.getElementById('said').textContent`)}"`)
  await wait(1500)
  await picture('page-sheet')
  const CODES = { Enter: '\uE007', Escape: '\uE00C', Right: '\uE014', Down: '\uE015', Up: '\uE013', Tab: '\uE004', PageDown: '\uE00F' }
  for (const [i, key] of keys.entries()) {
    const value = CODES[key] ?? key
    await ask('input.performActions', { context, actions: [{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value }, { type: 'keyUp', value }] }] })
    await wait(700)
    if (i === keys.length - 1) await picture('page-keys')
  }
  console.log('frames a second:', await run(`new Promise(done => { let n = 0; const from = performance.now(); const f = () => { n++; performance.now() - from > 2000 ? done(Math.round(n / 2)) : requestAnimationFrame(f) }; f() })`))
} catch (x) { console.log(String(x)); end(1); await wait(1000) }
end(0)
