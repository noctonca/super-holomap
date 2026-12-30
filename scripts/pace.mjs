// How long the page's program takes for what a user does with it, frame by frame, and whether two builds of it draw the
// same. Usage: pace.mjs DIR PAGE [PAGE]: a game's folder, and one or two built pages, such as build/page. Two take turns.
// What each draws is compared to the byte, all pictures that it uploads and where it puts them. Nothing is seen or heard.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { EVENT } from '../web/page/toolkit.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { pick, read } = await import(pathToFileURL(join(root, 'web/page/files.js')))
const [dir, ...pages] = process.argv.slice(2)
if (!dir || !pages.length || pages.length > 2) { console.error('usage: pace.mjs DIR PAGE [PAGE]'); process.exit(2) }
/** Each is timed this often, and once more to warm up. */
const TURNS = Number(process.env.TURNS ?? 3)
const [WIDTH, HEIGHT] = (process.env.SIZE ?? '1024x710').split('x').map(Number)
const ENTER = 13, ESCAPE = 27, RIGHT = 63235, UP = 63232, DOWN = 63233
/** Between two frames, in milliseconds: 60 a second. */
const STEP = 1000 / 60

const under = (at, path = '/') => readdirSync(at).flatMap(name => {
  const to = join(at, name), stat = statSync(to)
  return stat.isDirectory() ? under(to, `${path}${name}/`) : [{ path: path + name, file: { size: stat.size, arrayBuffer: async () => readFileSync(to), slice: () => ({ arrayBuffer: async () => new ArrayBuffer(0) }) } }]
})
const picked = await pick(under(resolve(dir)))
const files = await read(picked, () => {})

/** The program with nothing shown yet. `hash` takes what it draws, for as long as there is one. */
async function begin(page) {
  const { open } = await import(pathToFileURL(join(resolve(page), 'core.js')))
  const module = new WebAssembly.Module(readFileSync(join(page, 'viewer.wasm')))
  let clock = 0, last = 0, shown = [], hash = null
  const quiet = { play: () => 0, heard: () => -1, hush() {}, hold() {}, go() {} }
  const screen = {
    size: () => ({ width: WIDTH, height: HEIGHT, scale: 2 }),
    measure: (text, points) => text.length * points / 2,
    metrics: points => [points * 0.8, points * 0.2, 0, points * 0.7],
    image(id, rgba, w, h) { id ||= ++last; hash?.update(`${id} ${w} ${h}`).update(rgba); return id },
    present(things) { shown = things; hash?.update(JSON.stringify(things)) },
    fullscreen() {},
  }
  const from = performance.now()
  const viewer = open(module, files, screen, quiet, () => clock)
  viewer.frame()
  const start = performance.now() - from
  const frame = () => { clock += STEP; const t = performance.now(); viewer.frame(); return performance.now() - t }
  return {
    start, frame,
    take(to) { hash = to },
    key(code) { viewer.post(EVENT.key, 0, code, code) },
    rest(ms) { clock += ms; for (let i = 0; i < 40; i++) frame() },
    group(name) {
      const groups = [...new Set(shown.filter(t => t.kind === 'text').map(t => t.text))].filter(t => ['Holomap', 'Islands', 'Models', 'Rooms', 'Films', 'Pictures', 'Sounds'].includes(t))
      if (!groups.includes(name)) return false
      viewer.post(EVENT.key, 0, 49 + groups.indexOf(name), 49 + groups.indexOf(name))
      return true
    },
  }
}

/** What is timed: getting there, and what to do before each frame. */
const DOING = {
  'globe, turned': ['Holomap', 0, (p, i) => { if (i % 30 === 0) p.key(RIGHT) }],
  'island, flown over': ['Islands', 0, (p, i) => { if (i % 6 === 0) p.key(i % 60 < 30 ? UP : RIGHT) }],
  'room with its people': ['Rooms', 4, () => {}],
  'model, turning': ['Models', 0, (p, i) => { if (i === 0) p.key(114) }],
  'sheet of models': ['Models', null, () => {}],
  'sheet of rooms, page by page': ['Rooms', null, (p, i) => { if (i % 60 === 0) p.key(63277) }],
}

async function run(page, compared) {
  const out = {}, p = await begin(page)
  out['from the files to the first picture'] = { times: [p.start] }
  // It starts with the holomap open.
  p.key(ESCAPE); p.rest(50)
  for (const [name, [group, slot, each]] of Object.entries(DOING)) {
    if (!p.group(group)) continue
    const hash = createHash('sha256'), times = []
    if (compared) p.take(hash)
    p.rest(1000)
    if (slot !== null) {
      for (let i = 0; i < slot; i++) p.key(RIGHT)
      p.rest(1000)
      p.key(ENTER)
      const opening = p.frame()
      if (!compared) (out[`opening: ${name}`] ??= { times: [] }).times.push(opening)
      p.rest(300)
    }
    for (let i = 0; i < 240; i++) { each(p, i); times.push(p.frame()) }
    out[name] = { times, sum: compared ? hash.digest('hex') : null }
    p.take(null)
    if (slot !== null) p.key(ESCAPE)
    p.rest(50)
  }
  return out
}

const drawn = []
for (const page of pages) drawn.push(await run(page, true))
const all = pages.map(() => ({}))
for (let turn = 0; turn < TURNS; turn++) for (const [k, page] of pages.entries()) {
  for (const [name, { times }] of Object.entries(await run(page, false))) (all[k][name] ??= []).push(...times)
}
const at = (times, part) => [...times].sort((a, b) => a - b)[Math.min(times.length - 1, Math.floor(times.length * part))].toFixed(2).padStart(8)
let wrong = false
console.log(`${`${WIDTH} x ${HEIGHT}, milliseconds`.padEnd(48)}${pages.map(() => '  median     95%').join('  |')}`)
for (const name of Object.keys(all[0])) {
  const same = pages.length === 1 || !drawn[0][name]?.sum ? '' : drawn[0][name].sum === drawn[1][name].sum ? '   drawn the same' : '   DRAWN DIFFERENTLY'
  wrong ||= same.includes('DIFF')
  console.log(name.padEnd(48) + all.map(a => at(a[name], 0.5) + at(a[name], 0.95)).join('  |') + same)
}
process.exit(wrong ? 1 : 0)
