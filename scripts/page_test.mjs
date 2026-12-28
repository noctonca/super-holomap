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
/** The same for a globe or a plan. */
const RESTED_MS = Number(/RESTED_MS: u64 = (\d+)/.exec(readFileSync(join(root, 'viewer/globe.blood'), 'utf8'))[1])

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
  Holomap: ['Holomap'],
  Islands: ['Islands'], Models: ['Models', 'Objects'], Rooms: ['Rooms'],
  Pictures: ['Sprites', 'World', 'Animated', 'Bricks', 'Screens'], Sounds: ['Sounds', 'Voices'],
}
const OPENED = ['Holomap', 'Islands', 'Models', 'Objects', 'Rooms', 'Screens']
const ENTER = 13, ESCAPE = 27, RIGHT = 63235, UP = 63232
/** From a globe to a plan, to a place outdoors on its island, about there, and back again; twice. Says what is wrong. */
function travel({ key, said, wait, view }) {
  const LONG = 5000
  const same = (a, b) => a && b && a.length === b.length && a.every((n, i) => n === b[i])
  // The frame blinks and arrows move, so pictures are compared at the same time of both, on the page that was left.
  const named = () => said().join('|')
  wait(LONG)
  key(RIGHT)
  wait(LONG)
  const globe = named()
  key(ENTER)
  wait(LONG)
  if (named() === globe) return 'no plan opened'
  // To a place outdoors: there the keys are those for flying.
  let steps = 0, plan
  const outdoors = () => said().includes('Fly')
  for (; steps < 60; steps++) {
    plan = named()
    key(ENTER)
    wait(100)
    if (outdoors()) break
    if (named() === plan) return `nothing opened from: ${plan}`
    key(ESCAPE)
    wait(LONG)
    if (named() !== plan) return `Escape from a room gave: ${named()}, not: ${plan}`
    key(RIGHT)
    wait(LONG)
  }
  if (!outdoors()) return 'no place outdoors'
  const start = view().rgba.slice()
  for (let i = 0; i < 20; i++) { key(UP); wait(50) }
  wait(LONG)
  if (same(view().rgba, start)) return 'the flight did not move'
  key(ESCAPE)
  wait(LONG)
  if (named() !== plan) return `Escape from a flight gave: ${named()}, not: ${plan}`
  key(ENTER)
  wait(100)
  if (!same(view().rgba, start)) return 'the second flight started somewhere else'
  key(ESCAPE)
  wait(LONG)
  key(ESCAPE)
  wait(LONG)
  if (named() !== globe) return `Escape from a plan gave: ${named()}, not: ${globe}`
}
/** The same from LBA1's globe, where every place is a room: to one, back, on by hand, to that one's, and back. */
function visit({ key, said, wait }) {
  const LONG = 5000
  const named = () => said().join('|')
  const line = () => said().find(t => /\.$/.test(t))
  wait(LONG)
  const seen = new Set()
  for (let i = 0; i < 30; i++) {
    const room = /Room (\d+)/.exec(line())?.[1]
    if (!room) return `place ${i} says: ${line()}`
    seen.add(room)
    const globe = named()
    key(ENTER)
    wait(100)
    if (!line().includes(`Room ${room} of`)) return `room ${room} gave: ${line()}`
    key(ESCAPE)
    wait(LONG)
    if (named() !== globe) return `Escape from a room gave: ${named()}, not: ${globe}`
    // Now and then it is tilted first, which chooses what is then in the middle.
    if (i % 14 === 13) { key(UP); wait(100) }
    key(RIGHT)
    wait(LONG)
  }
  if (seen.size < 12) return `only ${seen.size} different rooms`
}
/** Through every way out of the first rooms and back, with the people moving and still. Says what is wrong. */
function walk({ key, said, wait, view }, group, outdoors) {
  const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i])
  const line = () => said().find(t => /\.$/.test(t))
  const press = (code, ms = 100) => { key(code); wait(ms) }
  const D = 100, T = 116, NEXT = 46, S = 115, L = 108, HOME = 63273
  press(ESCAPE)
  press(49 + group)
  press(ENTER)
  let through = 0, deep = 0, flown = 0, moved = 0, told = 0, same_scripts = 0
  for (let room = 0; room < 20; room++) {
    const here = line(), before = view().rgba.slice()
    wait(300)
    if (!same(view().rgba, before)) {
      moved++
      press(T)
      const alone = view().rgba.slice()
      wait(300)
      if (!same(view().rgba, alone)) return `something moves without people in: ${here}`
      press(T)
    }
    // Everybody's two scripts, for a few of them, and Escape, which closes only that.
    for (let i = 0; i < 4; i++) {
      press(S)
      if (!said().includes('Where to go')) return `S shows nobody in: ${here}`
      const about = said().join('|')
      press(L)
      if (said().join('|') === about) same_scripts++
      told++
      if (i < 3) continue
      press(ESCAPE)
      if (line() !== here || said().includes('Where to go')) return `Escape from a script gave: ${line()}, not: ${here}`
    }
    press(HOME)
    const seen = new Set()
    for (;;) {
      press(D)
      const to = line()
      if (to === here || seen.size === 3) break
      if (!to.startsWith('To ')) return `a way out of ${here} says: ${to}`
      if (seen.has(to)) break
      seen.add(to)
      press(ENTER)
      if (line() === to) return `nothing opened from ${here} ${to}`
      through++
      if (said().includes('Fly')) flown++
      else {
        // One further, and back over both: Escape goes back one way out at a time.
        const second = line()
        press(D)
        if (line() !== second) {
          press(ENTER)
          if (line() !== here) {
            deep++
            press(ESCAPE)
            if (line() !== second) return `Escape after two ways out gave: ${line()}, not: ${second}`
          } else { press(D, 0); while (line() !== to) press(D); press(ENTER) }
        }
      }
      press(ESCAPE)
      if (line() !== here) return `Escape after ${to} gave: ${line()}, not: ${here}`
    }
    press(NEXT)
  }
  if (same_scripts > told / 2) return `${same_scripts} of ${told} have twice the same script`
  if (!through || !moved || outdoors && !flown) return `${through} ways out, ${flown} of them outdoors, and people moving in ${moved} rooms`
  console.log(`same: every one of ${through} ways out leads somewhere and back, ${flown} of them outdoors, and ${deep} of them two deep; ${moved} of 20 rooms with people moving, and ${told} times the scripts of one`)
}

let failed = 0
const temporary = mkdtempSync(join(tmpdir(), 'page-'))
/** The page's program with a screen of its own, what is on that, and a clock to turn. */
function begin(files) {
  let clock = 0, shown = [], last = 0, shape = { width: 1024, height: 710, scale: 2 }
  const images = new Map()
  const screen = {
    size: () => shape,
    measure: (text, points) => text.length * points / 2,
    metrics: points => [points * 0.8, points * 0.2, 0, points * 0.7],
    image(id, rgba, w, h) { id ||= ++last; images.set(id, { rgba: rgba.slice(), w, h }); return id },
    present(things) { shown = things },
    fullscreen() {},
  }
  const viewer = open(module, files, screen, { play: () => 0, heard: () => -1, hush() {} }, () => clock)
  viewer.frame()
  return {
    key(code) { viewer.post(EVENT.key, 0, code, code); viewer.frame() },
    resize(width, height) { shape = { width, height, scale: 2 }; viewer.frame(); viewer.frame() },
    said: () => shown.filter(t => t.kind === 'text').map(t => t.text),
    wait(ms) { clock += ms; viewer.frame(); viewer.frame() },
    view: () => images.get(shown.find(t => t.kind === 'image' && t.rect[2] === 984)?.id),
  }
}
for (const dir of process.argv.slice(2)) {
  const files = await read(pick(under(dir)), () => {})
  const { key, said, wait, view, resize } = begin(files)
  const before = failed
  // With one file cut short the rest still opens, and the page names the file until a key is pressed.
  for (const [path, bytes] of files) {
    if (!path.endsWith('.HQR')) continue
    const cut = begin(new Map(files).set(path, bytes.slice(0, bytes.length >> 1)))
    const name = path.slice(3), told = () => cut.said().some(t => t.startsWith(`${name} can't be read`))
    // Without LBA2's voices nothing needs its texts but names.
    if (!told() && name !== 'TEXT.HQR') { failed++; console.log(`DIFFERENT: nothing is said of a damaged ${name}`) }
    // The first group's key.
    cut.key(49)
    if (told() || !cut.said().length) { failed++; console.log(`DIFFERENT: ${name} is still named`) }
  }
  if (failed === before) console.log('same: whichever file is cut short, the rest opens and that file is named')
  // The page can't read films, so it has no row for them.
  if (said().includes('Films')) { failed++; console.log('DIFFERENT: the page has films') }
  // A game with a holomap starts with it open.
  if (said().includes('Holomap')) {
    // LBA1 has no islands to fly over.
    const wrong = (said().includes('Islands') ? travel : visit)(begin(files))
    if (wrong) failed++
    console.log(wrong ? `DIFFERENT: a journey on the holomap: ${wrong}` : 'same: every way back from a journey on the holomap leads to what was left')
    key(27)
  }
  // Shadows and words are one text each, so a group's row is its place among those with their number.
  const groups = [...new Set(said())].filter(t => SETS[t])
  const astray = walk(begin(files), groups.indexOf('Rooms'), groups.includes('Islands'))
  if (astray) failed++
  if (astray) console.log(`DIFFERENT: a walk through the rooms: ${astray}`)
  for (const [i, tab] of groups.flatMap((group, i) => SETS[group].map(tab => [i, tab]))) {
    // A group's key opens its first set, and in the group already its next one.
    const first = tab === SETS[groups[i]][0]
    if (!first && !said().includes(tab)) continue
    if (i > 0 || !first) key(49 + i)
    if (!OPENED.includes(tab)) continue
    // LBA1's holomap has a single page.
    const pick = tab === 'Holomap' && !groups.includes('Islands') ? 0 : 1
    if (pick) key(63235)
    key(13)
    wait(tab === 'Holomap' ? RESTED_MS : SHOT_MS)
    const mine = view()
    const to = join(temporary, 'shot.png')
    execFileSync(join(root, 'build/viewer'), ['--explore', to, tab, String(pick), dir])
    const theirs = png(to)
    let different = mine ? 0 : -1
    if (mine) for (let y = 0; y < mine.h; y++) for (let x = 0; x < mine.w; x++) {
      const at = (y * mine.w + x) * 4, from = ((y + 192) * theirs.w + x + 40) * theirs.n
      // The chosen place's name is written over the picture, and only the desktop's picture has it.
      if (tab === 'Holomap' && y > mine.h - 80 && Math.abs(x - mine.w / 2) < 500) continue
      if (mine.rgba[at + 3] === 255 && [0, 1, 2].some(i => mine.rgba[at + i] !== theirs.out[from + i])) different++
    }
    if (different) failed++
    console.log(`${different ? 'DIFFERENT' : 'same'}: ${tab} in ${dir.split('/').at(-1)}, "${said().at(-1) && said().find(t => /\.$/.test(t))}"${different ? `, ${different} pixels` : ''}`)
    if (tab === 'Screens') {
      // Another size of the window leaves the zoom as it is.
      const zoom = () => said().find(t => /%\.$/.test(t))?.split(' ').at(-1)
      key(61)
      const before = zoom()
      resize(1300, 900)
      if (zoom() !== before) { failed++; console.log(`DIFFERENT: a picture at ${before} is at ${zoom()} in a larger window`) }
      resize(1024, 710)
    }
    key(27)
  }
}
rmSync(temporary, { recursive: true })
process.exit(failed ? 1 : 0)
