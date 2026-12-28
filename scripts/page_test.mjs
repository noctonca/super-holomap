// Runs the web page's program without a browser and compares it with the desktop viewer: the open island,
// model, object, room and full-screen picture of each game have to be the same to the pixel. Usage: page_test.mjs DIR...
import { readFileSync, readdirSync, statSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { inflateSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { open, EVENT } from '../web/page/core.js'
import { pick, read } from '../web/page/files.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const module = new WebAssembly.Module(readFileSync(join(root, 'build/page/viewer.wasm')))
/** What the desktop viewer takes as the time in its pictures: SHOT_NS in viewer/main.blood. */
const SHOT_MS = Number(/SHOT_NS: u64 = ([\d_]+)/.exec(readFileSync(join(root, 'viewer/main.blood'), 'utf8'))[1].replaceAll('_', '')) / 1e6

const under = (dir, path = '/') => readdirSync(dir).flatMap(name => {
  const at = join(dir, name), stat = statSync(at)
  return stat.isDirectory() ? under(at, `${path}${name}/`) : [{ path: path + name, file: { size: stat.size, arrayBuffer: async () => readFileSync(at) } }]
})

/** The pixels of an 8-bit PNG without interlacing, as RGBA. */
function png(path) {
  const data = readFileSync(path), parts = []
  let w, h, n
  for (let at = 8; at < data.length;) {
    const size = data.readUInt32BE(at), kind = data.toString('latin1', at + 4, at + 8), body = data.subarray(at + 8, at + 8 + size)
    if (kind === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); n = { 2: 3, 6: 4 }[body[9]] }
    if (kind === 'IDAT') parts.push(body)
    at += size + 12
  }
  const raw = inflateSync(Buffer.concat(parts)), line = w * n, out = Buffer.alloc(line * h)
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (line + 1)]
    for (let x = 0; x < line; x++) {
      const a = x < n ? 0 : out[y * line + x - n], b = y ? out[(y - 1) * line + x] : 0, c = x < n || !y ? 0 : out[(y - 1) * line + x - n]
      const p = a + b - c, [pa, pb, pc] = [p - a, p - b, p - c].map(Math.abs)
      const guess = [0, a, b, a + b >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter]
      out[y * line + x] = raw[y * (line + 1) + 1 + x] + guess
    }
  }
  return { w, h, n, out }
}

/** The sets of each group, in their order. Those a game doesn't have aren't on its screen. */
const SETS = {
  Islands: ['Islands'], Models: ['Models', 'Objects'], Rooms: ['Rooms'],
  Pictures: ['Sprites', 'World', 'Animated', 'Bricks', 'Screens'], Sounds: ['Sounds', 'Voices'],
}
const OPENED = ['Islands', 'Models', 'Objects', 'Rooms', 'Screens']
let failed = 0
const temporary = mkdtempSync(join(tmpdir(), 'page-'))
for (const dir of process.argv.slice(2)) {
  let clock = 0
  const images = new Map()
  let shown = [], last = 0
  const screen = {
    size: () => ({ width: 1024, height: 710, scale: 2 }),
    measure: (text, points) => text.length * points / 2,
    metrics: points => [points * 0.8, points * 0.2, 0, points * 0.7],
    image(id, rgba, w, h) { id ||= ++last; images.set(id, { rgba: rgba.slice(), w, h }); return id },
    present(things) { shown = things },
    fullscreen() {},
  }
  const files = await read(pick(under(dir)), () => {})
  const viewer = open(module, files, screen, { play: () => 0, heard: () => -1, hush() {} }, () => clock)
  const key = code => { viewer.post(EVENT.key, 0, code, code); viewer.frame() }
  const said = () => shown.filter(t => t.kind === 'text').map(t => t.text)
  viewer.frame()
  // Shadows and words are one text each, so a group's row is its place among those with their number.
  const groups = [...new Set(said())].filter(t => SETS[t])
  let set = -1
  for (const [i, tab] of groups.flatMap((group, i) => SETS[group].map(tab => [i, tab]))) {
    // A group's key opens its first set, and in the group already its next one.
    const first = tab === SETS[groups[i]][0]
    if (!first && !said().includes(tab)) continue
    if (i > 0 || !first) key(49 + i)
    set++
    if (!OPENED.includes(tab)) continue
    key(63235)
    key(13)
    clock += SHOT_MS
    viewer.frame()
    viewer.frame()
    const view = shown.find(t => t.kind === 'image' && t.rect[2] === 984)
    const mine = view && images.get(view.id)
    const to = join(temporary, 'shot.png')
    execFileSync(join(root, 'build/viewer'), ['--explore', to, String(set), '1', dir])
    const theirs = png(to)
    let different = mine ? 0 : -1
    if (mine) for (let y = 0; y < mine.h; y++) for (let x = 0; x < mine.w; x++) {
      const at = (y * mine.w + x) * 4, from = ((y + 192) * theirs.w + x + 40) * theirs.n
      if (mine.rgba[at + 3] === 255 && [0, 1, 2].some(i => mine.rgba[at + i] !== theirs.out[from + i])) different++
    }
    if (different) failed++
    console.log(`${different ? 'DIFFERENT' : 'same'}: ${tab} in ${dir.split('/').at(-1)}, "${said().at(-1) && said().find(t => /\.$/.test(t))}"${different ? `, ${different} pixels` : ''}`)
    key(27)
  }
}
rmSync(temporary, { recursive: true })
process.exit(failed ? 1 : 0)
