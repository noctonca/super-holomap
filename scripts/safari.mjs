// The web page in the engine of this Mac's Safari, as firefox.mjs has it in Firefox: safari.swift is the window around it. It isn't Safari
// itself, whose own automation has to be allowed in its settings. The page asks for the folder as it does there, and the answer is GAME.
import { spawn, execFileSync } from 'node:child_process'
import { statSync, mkdirSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'
import { served, opened, wait } from './served.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const from = join(here, 'safari.swift'), host = join(here, '../build/safari')
/** What AppKit calls them: the text, and the key's number. */
const KEYS = { Enter: ['\r', 36], Escape: ['\u001b', 53], Right: ['\uf703', 124], Left: ['\uf702', 123], Down: ['\uf701', 125], Up: ['\uf700', 126], Home: ['\uf729', 115], Tab: ['\t', 48], PageDown: ['\uf72d', 121], Space: [' ', 49] }

/** As in firefox.mjs. The screen's own density is used. Ends the process. */
export async function withPage({ game, shape, limit = 120000 }, work) {
  const age = at => statSync(at, { throwIfNoEntry: false })?.mtimeMs ?? 0
  if (age(host) < age(from)) { mkdirSync(dirname(host), { recursive: true }); execFileSync('swiftc', ['-O', '-swift-version', '5', '-o', host, from], { stdio: 'inherit' }) }
  const { url, close } = await served()
  const safari = spawn(host, [url, resolve(game), ...shape.split('x')], { stdio: ['pipe', 'pipe', 'inherit'] })
  const end = code => { safari.kill(); close(); process.exit(code) }
  setTimeout(() => { console.log('took too long'); end(1) }, limit)
  let count = 0, ready
  const loaded = new Promise(r => { ready = r }), waiting = new Map()
  createInterface(safari.stdout).on('line', line => {
    const m = JSON.parse(line)
    if (m.ready) ready()
    if (m.said) console.log('page says:', m.said)
    if (m.asked) console.log('the page asked for', m.asked)
    if (m.id) waiting.get(m.id)(m)
  })
  safari.on('exit', () => { console.log('its window ended'); end(1) })
  const ask = async (order, more = {}) => {
    const id = ++count
    const got = new Promise(r => waiting.set(id, r))
    safari.stdin.write(`${JSON.stringify({ id, order, ...more })}\n`)
    const m = await got
    if (m.wrong) throw Error(`${order}: ${m.wrong}`)
    return m.value
  }
  let code = 0
  try {
    await loaded
    const run = code => ask('run', { code })
    const mouse = (kind, [x, y]) => ask('mouse', { kind, x, y })
    await work({
      run,
      choose: async () => {
        const [x, y] = JSON.parse(await run(`(() => { const b = document.getElementById('choose').getBoundingClientRect(); return JSON.stringify([b.x + b.width / 2, b.y + b.height / 2]) })()`))
        await mouse('down', [x, y])
        await mouse('up', [x, y])
        await opened(run)
      },
      press: name => { const [text, number] = KEYS[name] ?? [name, 0]; return ask('key', { text, code: number, special: text >= '\uf700' }) },
      picture: async () => Buffer.from(await ask('picture'), 'base64'),
      drag: async (from, to) => {
        await mouse('down', from)
        for (let i = 1; i <= 10; i++) { await mouse('drag', [0, 1].map(k => from[k] + (to[k] - from[k]) * i / 10)); await wait(16) }
        await mouse('up', to)
      },
    })
  } catch (x) { console.log(String(x)); code = 1 }
  safari.removeAllListeners('exit')
  end(code)
}
