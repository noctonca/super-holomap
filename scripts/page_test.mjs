// Runs the web page's program without a browser and compares it with the desktop viewer: the open island,
// model, object, room, film and full-screen picture of each game have to be the same to the pixel. Usage: page_test.mjs DIR... With --music in front it does only the music, with --lines what people say, with --lives who lives in a room, and with --copies what it finds in two folders.
import { readFileSync, readdirSync, statSync, mkdtempSync, mkdirSync, symlinkSync, rmSync, openSync, readSync, closeSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { inflateSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join, dirname, basename, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { open } from '../web/page/core.js'
import { EVENT, EVENT_UNITS } from '../web/page/toolkit.js'
import { pick, read } from '../web/page/files.js'
import { flows as makeFlows } from '../web/page/tunes.js'
import { compare, reels, LOOK_BYTES } from './page_films.mjs'
import { tunes, samples, readWhole, speaker, find, READ } from './page_tunes.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const module = new WebAssembly.Module(readFileSync(join(root, 'build/page/viewer.wasm')))
/** What the desktop viewer takes as the time in its pictures: SHOT_NS in app/main.blood. */
const SHOT_MS = Number(/SHOT_NS: u64 = ([\d_]+)/.exec(readFileSync(join(root, 'app/main.blood'), 'utf8'))[1].replaceAll('_', '')) / 1e6
/** The same for a globe or a plan. */
const RESTED_MS = Number(/RESTED_MS: u64 = (\d+)/.exec(readFileSync(join(root, 'viewer/globe.blood'), 'utf8'))[1])

/** Bytes of a file, as a browser gives a part of one. */
function part(at, from, to) {
  const file = openSync(at, 'r'), out = new Uint8Array(to - from)
  try { return out.buffer.slice(0, readSync(file, out, 0, to - from, from)) } finally { closeSync(file) }
}

const under = (dir, path = '/') => readdirSync(dir).flatMap(name => {
  const at = join(dir, name), stat = statSync(at)
  return stat.isDirectory() ? under(at, `${path}${name}/`) : [{ path: path + name, file: { at, size: stat.size, arrayBuffer: async () => readFileSync(at), slice: (from, to) => ({ arrayBuffer: async () => part(at, from, to) }) } }]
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
  Islands: ['Islands'], Models: ['Models', 'Objects'], Rooms: ['Rooms'], Films: ['Films', 'Credits'],
  Pictures: ['Sprites', 'World', 'Animated', 'Bricks', 'Screens'], Sounds: ['Sounds', 'Voices', 'Music'],
}
const OPENED = ['Holomap', 'Islands', 'Models', 'Objects', 'Rooms', 'Screens']
/** How wide these are on the screen, in points: the sheet, and an open film. */
const SHEET = 672, FILM = 800, CREDITS = 640
const LONG_FILM = 8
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
    const room = /[Rr]oom (\d+)/.exec(line())?.[1]
    if (!room) return `place ${i} says: ${line()}`
    seen.add(room)
    const globe = named()
    key(ENTER)
    wait(100)
    if (!line().toLowerCase().includes(`room ${room}.`)) return `room ${room} gave: ${line()}`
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
/** From the holomap to a room, from somebody there to their model, and with Escape back over both. Says what is wrong. */
function aside({ key, said, wait }, plans) {
  const LONG = 5000, S = 115
  const line = () => said().find(t => /\.$/.test(t))
  wait(LONG)
  if (plans) { key(ENTER); wait(LONG) }
  for (let i = 0; i < 40; i++) {
    const map = said().join('|')
    key(ENTER)
    wait(100)
    const room = line()
    if (said().includes('Script')) for (let who = 0; who < 40; who++) {
      key(S)
      if (!said().includes('Its model')) continue
      key(ENTER)
      wait(100)
      if (!said().includes('Turn')) return `no model from: ${room}`
      key(ESCAPE)
      wait(100)
      if (line() !== room) return `Escape from a model gave: ${line()}, not: ${room}`
      key(ESCAPE)
      wait(LONG)
      return said().join('|') === map ? undefined : `Escape from the room gave: ${said().join('|')}, not: ${map}`
    }
    key(ESCAPE)
    wait(LONG)
    key(RIGHT)
    wait(LONG)
  }
  return 'nobody with a model'
}
/** Through every way out of the first rooms and back, with the people moving and still. Says what is wrong. */
function walk({ key, said, wait, view }, group, outdoors) {
  const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i])
  const line = () => said().find(t => /\.$/.test(t))
  const press = (code, ms = 100) => { key(code); wait(ms) }
  const D = 100, T = 116, NEXT = 46, S = 115, L = 108, P = 112, ZOOM = 61, UNZOOM = 45, HOME = 63273
  press(ESCAPE)
  press(49 + group)
  press(ENTER)
  let through = 0, deep = 0, flown = 0, moved = 0, told = 0, same_scripts = 0, walked = 0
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
    // Whoever has a track walks it, or stands where the scene starts.
    if (said().includes('Stand still')) {
      walked++
      press(P)
      if (!said().includes('Walk') || said().includes('Stand still')) return `P does not stop the walking in: ${here}`
      press(P, 4000)
      if (!said().includes('Stand still') || line() !== here) return `P does not start the walking in: ${here}`
    }
    // Everybody's two scripts, for a few of them, and Escape, which closes only that.
    for (let i = 0; i < 4; i++) {
      press(S)
      if (!said().includes('Where to go')) return `S shows nobody in: ${here}`
      const about = said().join('|')
      // Only what changes is drawn again as they walk, which gives what drawing all of it gives.
      wait(200)
      wait(200)
      const drawn = view().rgba.slice()
      press(ZOOM, 0)
      press(UNZOOM, 0)
      if (!same(view().rgba, drawn)) return `not all that changed was drawn again beside ${said().find(t => /^No\.|\(no\. \d+\)|^Twinsen/.test(t))} in: ${here}`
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
  if (!through || !moved || !walked || outdoors && !flown) return `${through} ways out, ${flown} of them outdoors, and people moving in ${moved} rooms`
  console.log(`same: every one of ${through} ways out leads somewhere and back, ${flown} of them outdoors, and ${deep} of them two deep; ${moved} of 20 rooms with people moving, ${walked} with tracks to walk, and ${told} times the scripts of one`)
}

/** From voices to where they are said, that line of the script, and back. It has to have the same sound there. Says what is wrong. */
function speak({ key, said, wait, view, sounds }, group) {
  const R = 114, V = 118, P = 112, S = 115
  const line = () => said().find(t => /^LBA\d voices, voice|[Rr]oom \d+( of \d+)?\. \d+%\.$|^To |of scene \d+\.$/.test(t)), press = code => { key(code); wait(16) }
  press(49 + group)
  press(49 + group)
  if (!line()) return `no voices: ${said().join('|')}`
  // Outdoors LBA2's people speak too.
  const outside = said().includes('Islands') ? 3 : 0
  let heard = 0, silent = 0, out = 0
  for (let i = 0; i < 600 && (heard < 12 || out < outside || !silent); i++, press(RIGHT)) {
    const here = line()
    const isle = said().includes('Island')
    if (!said().includes('Room') && !isle) {
      silent++
      press(R)
      if (line() !== here) return `R from a voice that nobody says gave: ${line()}`
      continue
    }
    press(P)
    const wav = sounds.given()
    if (!wav) return `P plays nothing at: ${here}`
    press(R)
    if (!(isle ? /of scene/ : /[Rr]oom \d+/).test(line()) || !said().includes('What to do') || sounds.given()) return `R from ${here} gave: ${said().join('|')}`
    if (!said().includes('Play') || said().includes('Stop')) return `nothing to play in the script from: ${here}`
    press(V)
    if (!sounds.given() || Buffer.compare(Buffer.from(sounds.given()), Buffer.from(wav))) return `another sound in the room than at: ${here}`
    if (said().filter(t => t === 'Stop').length !== 1) return `the line that plays isn't shown from: ${here}`
    // Every way out of the script ends it.
    if (heard % 2) { press(S); if (sounds.given()) return `it goes on beside another script, from: ${here}` }
    press(ESCAPE)
    if (sounds.given() || said().includes('What to do')) return `Escape left the voice or the script on, from: ${here}`
    press(ESCAPE)
    if (line() !== here || sounds.given()) return `Escape from the room gave: ${line()}, not: ${here}`
    heard++
    if (isle) out++
  }
  if (heard < 12 || out < outside || !silent) return `only ${heard} voices are said somewhere, and ${silent} not`
  console.log(`same: ${heard} voices from the sheet and from the script that has them said, there and back, ${out} of them outdoors, and ${silent} that no place has`)
}

/** The people of an island: they move, can be taken away, clicked, asked for one after the other, and sent on a track. Says what is wrong. */
function meet({ key, said, wait, view, drag }, group) {
  const S = 115, T = 116, L = 108
  const who = () => said().find(t => /of scene \d+\.$/.test(t)), copy = () => view().rgba.slice()
  const same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0
  key(49 + group)
  key(RIGHT)
  key(ENTER)
  wait(1000)
  if (!said().includes('Fly') || who()) return `no island: ${said().join('|')}`
  const first = copy()
  key(T)
  wait(0)
  const without = copy()
  if (same(first, without)) return 'T takes nobody away'
  key(T)
  wait(0)
  if (!same(first, copy())) return 'T brings others back'
  // The water has a new picture only at the next quarter of a second.
  wait(120)
  if (same(first, copy())) return 'nobody moves'
  const met = new Set()
  for (let i = 0; i < 12; i++) {
    key(S)
    wait(40)
    if (!who() || !said().includes('What to do')) return `S gave: ${said().join('|')}`
    met.add(who())
  }
  if (met.size !== 12) return `S meets only ${[...met].join('|')}`
  key(L)
  wait(40)
  if (!said().includes('What to do')) return 'L closes the script'
  key(ESCAPE)
  wait(40)
  if (said().includes('What to do') || !said().includes('Fly')) return `Escape from a script gave: ${said().join('|')}`
  // The view stayed at the last of them, who are about its middle.
  let clicked
  for (let y = 250; y < 480 && !clicked; y += 15) for (let x = 300; x < 700 && !clicked; x += 20) {
    drag([x, y])
    if (said().includes('What to do')) clicked = who()
  }
  if (!clicked) return 'nobody can be clicked'
  key(ESCAPE)
  // With nobody there, a click is on the land and what stands on it. Home is where the island was first seen from.
  key(63273)
  key(T)
  wait(40)
  const thing = () => said().find(t => /^Model \d+ of [A-Z0-9]+[:.]/.test(t)), things = new Map()
  for (let y = 150; y < 560; y += 25) for (let x = 60; x < 950; x += 30) {
    drag([x, y])
    wait(0)
    if (thing()) things.set(thing(), [...things.get(thing()) ?? [], [x, y]])
  }
  if (things.size < 3 || ![...things.keys()].some(t => / \(.*\)\.$/.test(t))) return `clicks on the land find: ${[...things.keys()].join('|')}`
  drag(things.values().next().value[0])
  wait(0)
  if (!thing()) return 'a second click says nothing'
  key(RIGHT)
  wait(400)
  if (thing()) return `after turning it still says ${thing()}`
  key(ESCAPE)
  if (said().includes('Fly')) return 'Escape does not leave the island'
  console.log(`same: people on an island move, are taken away and brought back, and open their scripts by S and by a click; ${things.size} things there say what they are`)
}

/** Twinsen on an island: put where one comes in, turned, dragged, spoken to, his script opened, and taken away. Says what is wrong. */
function settle({ key, said, wait, view, drag }, group) {
  const A = 97, NEXT = 46, Q = 113, S = 115, SPACE = 32, W = 119
  const line = () => said().find(t => /\.$/.test(t)), copy = () => view().rgba.slice(), speaking = () => said().includes('Go on')
  const same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0
  key(49 + group)
  key(ENTER)
  wait(1000)
  const before = copy()
  key(W)
  wait(0)
  if (!said().includes('Way in') || !line().startsWith('Click')) return `W asks for no place: ${line()}`
  key(ESCAPE)
  wait(0)
  if (said().includes('Way in') || !said().includes('Fly')) return 'Escape does not cancel that'
  key(W)
  drag([470, 420])
  wait(0)
  if (!said().includes('Take away') || same(before, copy())) return `a click puts nobody there: ${line()}`
  let was = copy()
  key(Q)
  wait(0)
  if (same(was, copy())) return 'Q does not turn him'
  // Where he stands, from the feet up.
  let held = false
  for (let y = 415; y > 340 && !held; y -= 10) {
    was = copy()
    const from = line()
    drag([470, y], [500, y + 5], [560, y + 20])
    wait(0)
    if (said().includes('What to do')) return 'a drag opens a script'
    held = !same(was, copy()) && line() === from
  }
  if (!held) return 'Twinsen cannot be dragged'
  key(W)
  wait(0)
  if (said().includes('Take away')) return 'W does not take him away'
  // From island to island, where one comes in, until somebody says something.
  let spoke = 0, put = 0
  for (let isle = 0; isle < 12; isle++, key(NEXT)) {
    wait(500)
    // The file that the game doesn't use has no scenes, so there is nowhere for him to be.
    if (!said().includes('Twinsen')) continue
    key(W)
    key(ENTER)
    wait(40)
    if (!said().includes('Take away')) return `Enter puts nobody at the way in of: ${line()}`
    put++
    key(A)
    for (let i = 0; i < 30 && !speaking(); i++) wait(100)
    if (!speaking()) continue
    spoke++
    for (let i = 0; i < 20 && speaking(); i++) key(SPACE)
    if (speaking()) return `Space does not go on in: ${line()}`
  }
  console.log(`same: Twinsen can be put on an island, turned, dragged and taken away, and where one comes in on ${put}, with somebody speaking on ${spoke}`)
}

/** On an island only whoever has their script open is heard to speak, their lives show there, and Space goes on. Says what is wrong. */
function listen({ key, said, wait, sounds }, group) {
  const NEXT = 46, SPACE = 32, H = 104, L = 108, S = 115
  const who = () => said().find(t => /of scene \d+\.$/.test(t)), speaking = () => said().includes('Go on')
  key(49 + group)
  key(ENTER)
  // At the beginning of the story no. 4 of scene 92 is hidden, comes after 13 seconds and speaks twice.
  for (let isle = 0; isle < 12; isle++, key(NEXT)) {
    wait(0)
    key(H)
    const first = (key(S), who())
    for (let n = 0; n < 300 && !/\b4\)? of scene 92\.$/.test(who()); n++) { key(S); wait(0); if (who() === first) break }
    if (!/\b4\)? of scene 92\.$/.test(who())) { if (who()) key(ESCAPE); continue }
    for (let i = 0; i < 2 && !said().includes('Part 1'); i++) { key(L); wait(0) }
    let spoke = 0, answered = false
    for (let i = 0; i < 100; i++) {
      wait(200)
      answered ||= said().some(t => /^(yes|no)(, |$)/.test(t))
      if (!speaking()) continue
      if (!spoke++ && !said().includes('Voices')) return 'there is no way to hear them'
      if (sounds.given()) return 'a voice begins unasked'
      key(SPACE)
    }
    if (!answered) return `no answers in: ${said().join('|')}`
    if (spoke !== 2) return `they spoke ${spoke} times`
    key(ESCAPE)
    key(ESCAPE)
    key(ENTER)
    for (let i = 0; i < 100; i++) { wait(200); if (speaking()) return 'somebody speaks over the island with no script open' }
    console.log('same: on an island whoever has their script open speaks, their life is answered there, and otherwise nobody speaks')
    return
  }
  return 'no. 4 of scene 92 is on no island'
}

/** The story's panel says where the chosen thing is changed, and R goes there: to other rooms and islands, with the same thing chosen, and back. Says what is wrong. */
function follow({ key, said, wait }, group) {
  const NEXT = 46, R = 114, Y = 121, DOWN = 63233
  const place = () => said().find(t => /^Changed in \d+ other scenes?\. R: /.test(t))
  const line = () => said().find(t => /\.$/.test(t))
  let gone = 0
  key(49 + group)
  key(ENTER)
  for (let room = 0; room < 30 && gone < 12; room++) {
    key(Y)
    wait(0)
    if (!said().includes('The story')) return `Y opens no story in: ${line()}`
    for (let i = 0; i < 6 && !place(); i++) key(DOWN)
    if (place()) {
      const [from, to] = [line(), place().replace(/.* R: /, '')]
      key(R)
      wait(40)
      if (said().includes('The story')) return `R goes nowhere from: ${from}`
      if (line() === from) return `R stays in: ${from}`
      key(Y)
      wait(0)
      if (!said().some(t => /^Changed (in|only)/.test(t))) return `nothing is chosen after going to ${to}`
      key(ESCAPE)
      key(ESCAPE)
      wait(40)
      if (line() !== from) return `Escape does not come back from ${to} to: ${from} but to: ${line()}`
      gone++
    } else key(ESCAPE)
    key(NEXT)
    wait(0)
  }
  if (!gone) return 'nothing of the story is changed elsewhere'
  console.log(`same: from ${gone} rooms R goes to where something of the story is changed, and Escape comes back`)
}

/** The campaign, from the holomap: every step of every chapter leads to a place that opens, and Escape leads back to the holomap at once. Says what is wrong. */
function campaign({ key, said, wait }) {
  const G = 103, R = 114, DOWN = 63233
  const chapter = () => said().find(t => /^Chapter \d+ of \d+$/.test(t))
  const named = () => said().join('|')
  // The name of the place is spelled at first.
  wait(5000)
  const globe = named()
  // From a tab without a guide of its own, and back to it.
  key(51)
  wait(100)
  const other = named()
  key(G)
  wait(100)
  if (!chapter()) return `G opens no guide from the third tab, but: ${named()}`
  key(ESCAPE)
  wait(100)
  if (chapter() || named() !== other) return `Escape from a guide opened in the third tab gave: ${named()}, not: ${other}`
  key(49)
  key(ENTER)
  wait(5000)
  key(G)
  wait(40)
  if (!chapter()) return `G opens no guide, but: ${named()}`
  let gone = 0, chapters = 0
  const beside = new Set()
  const seen = new Set()
  const began = performance.now()
  key(R)
  wait(100)
  const first = performance.now() - began
  if (first > 4000) return `the first step takes ${Math.round(first)} ms`
  for (;; chapters++) {
    const now = chapter()
    // The script that the step is in, and back to the guide.
    const script = 115
    key(script)
    for (let i = 0; i < 100 && !said().includes('What to do'); i++) wait(50)
    if (!said().includes('What to do')) return `S in ${now} gave: ${named()}`
    key(ESCAPE)
    wait(0)
    if (chapter() !== now) return `Escape from the script in ${now} gave: ${named()}`
    for (let i = 0; i < 40; i++) {
      if (/Beside the story: /.test(named())) beside.add(now)
      if (/can't be opened/.test(named())) return `a step can't be gone to in ${now}`
      key(R)
      wait(100)
      if (chapter() !== now) return `R in ${now} gave: ${named()}`
      gone++
      const step = named()
      // What it brings opens, and Escape leads back to the guide.
      for (const what of said().map(t => /(?:See|Play) it with (\d)$/.exec(t)?.[1]).filter(Boolean)) {
        key(48 + Number(what))
        wait(100)
        if (chapter()) return `${what} in ${now} opens nothing: ${named()}`
        key(ESCAPE)
        wait(100)
        if (chapter() !== now) return `Escape from ${what} in ${now} gave: ${named()}`
        seen.add(`${now} ${step} ${what}`)
      }
      const before = named()
      key(DOWN)
      wait(0)
      if (named() === before && i) break
    }
    key(RIGHT)
    wait(0)
    if (chapter() === now) break
  }
  key(ESCAPE)
  key(ESCAPE)
  wait(5000)
  if (named() !== globe) return `Escape from the campaign gave: ${named()}, not: ${globe}`
  // Both games have five chapters or more with paths beside the story.
  if (beside.size < 5) return `paths beside the story only in ${[...beside].join()}`
  console.log(`same: the campaign leads to a place at each of its ${gone} steps, those beside the story too, the first in ${Math.round(first)} ms, in ${chapters + 1} chapters, to ${seen.size} things that Twinsen gets, and Escape back to the holomap`)
}

/** What stands on an island is what the story has there: where the guide says that the shuttle crashes, it lies. Says what is wrong. */
function crashed({ key, said, wait, drag }) {
  wait(5000)
  key(103)
  wait(40)
  for (let i = 1; i < 3; i++) { key(RIGHT); wait(0) }
  if (!said().some(t => t.startsWith('Chapter 3 '))) return `no third chapter, but: ${said().join('|')}`
  for (let i = 0; i < 3; i++) { key(63233); wait(0) }
  key(114)
  wait(3000)
  drag([580, 196])
  wait(100)
  if (!/flying saucer/i.test(said().join('|'))) return `a click on it gave: ${said().join('|')}`
  console.log('same: the guide leads to the meadow, and the crashed shuttle is there')
}
/** From the holomap, the first film that the guide has: it plays, and Escape leads back to the guide. Says what is wrong. */
function shownBy({ key, said, wait }) {
  const G = 103, DOWN = 63233
  const named = () => said().join('|')
  key(G)
  wait(40)
  for (let i = 0; i < 80; i++) {
    const what = said().map(t => /^Film\. Play it with (\d)$/.exec(t)?.[1]).find(Boolean)
    if (!what) {
      const before = named()
      key(DOWN)
      wait(0)
      if (named() === before) { key(RIGHT); wait(0) }
      continue
    }
    const step = named()
    key(48 + Number(what))
    for (let i = 0; i < 400 && !/ 0:0[1-9] of /.test(named()); i++) wait(50)
    if (!/ 0:0[1-9] of /.test(named())) return `a film from the guide gave: ${named()}`
    key(ESCAPE)
    wait(100)
    if (!/Play it with/.test(named())) return `Escape from a film gave: ${named()}, not: ${step}`
    key(ESCAPE)
    console.log(`same: the guide's film ${what} plays, and Escape leads back to its step`)
    return
  }
  return `no film in the guide, but: ${named()}`
}

/** The cards of the holomap's places: each place has one, and its lines lead to somewhere that Escape comes back from. Says what is wrong. */
function cards({ key, said, wait }) {
  const I = 105, DOWN = 63233
  const named = () => said().join('|')
  const about = () => said().find(t => /^(Room \d+|Outdoors), |^An island with /.test(t))
  wait(5000)
  key(I)
  wait(0)
  if (!about()) return `I opens no card, but: ${named()}`
  const seen = new Set(), met = new Set(), whole = /^An island with /.test(about())
  let places = 0, lines = 0, began = 0
  for (; places < 200; places++) {
    const now = named()
    if (!about()) return `a place without a card, after ${places}: ${now}`
    // The name below is spelled out, and the rest of the card says which it is.
    const card = said().slice(said().indexOf(about()) - 2).join('|')
    if (seen.has(card) && places > began + 3) {
      if (!whole || began) break
      // All islands: now the places of one, which its last line leads to.
      for (let i = 0; i < 60; i++) key(DOWN)
      key(ENTER)
      wait(60)
      if (!/^(Room|Outdoors)/.test(about() ?? '')) return `the last place of ${card} isn't on its plan: ${named()}`
      began = places
      continue
    }
    seen.add(card)
    for (const t of ['In the story', 'Who is there, now or later', 'Hidden', 'Music', 'Ways out', 'Places']) if (said().includes(t)) met.add(t)
    // Every line of the first places, and of some later ones.
    if (places < 3 || places % 9 == 0) {
      for (let n = 1; n <= 12; n++) {
        for (let i = 0; i < 40; i++) key(UP)
        for (let i = 0; i < n; i++) key(DOWN)
        wait(0)
        const before = about()
        key(ENTER)
        wait(60)
        if (/can't be/.test(named())) return `line ${n} of ${before} can't be opened: ${named()}`
        if (about() === before && n === 1 && places === 0) return `line ${n} of ${before} leads nowhere`
        for (let i = 0; i < 4 && about() !== before; i++) { key(ESCAPE); wait(60) }
        if (about() !== before) return `Escape from line ${n} of ${before} gave: ${named()}`
        lines++
      }
    }
    key(RIGHT)
    wait(0)
  }
  key(ESCAPE)
  wait(0)
  if (whole) {
    if (!/^An island/.test(about() ?? '')) return `Escape from a plan gave: ${named()}`
    key(ESCAPE)
    wait(0)
  }
  if (about()) return `Escape leaves the card open: ${named()}`
  console.log(`same: ${places} places of the holomap have a card, with ${[...met].join(', ')}, and ${lines} times a line led somewhere and Escape back`)
}

/** Words that stop everybody, and are heard only once that is asked for; and Twinsen put into a room of LBA2, moved, turned, asked for and taken away. Says what is wrong. */
function live({ key, said, wait, view, drag, point, sounds }, group, old) {
  const NEXT = 46, SPACE = 32, A = 97, L = 108, P = 112, Q = 113, S = 115, V = 118, W = 119
  const line = () => said().find(t => /\.$/.test(t)), speaking = () => said().includes('Go on')
  const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i])
  const now = () => view().rgba.slice()
  key(49 + group)
  key(ENTER)
  // The cupboards and chests of his house in LBA2.
  const hidden = new Set()
  if (!old) {
    for (let y = 120; y < 700; y += 12) for (let x = 40; x < 1000; x += 16) { point(x, y); const t = said().find(t => t.startsWith('Hidden here: ')); if (t) hidden.add(t) }
    if (!hidden.has('Hidden here: 15 coins.') || !hidden.has('Hidden here: 1 key.')) return `under the mouse is hidden: ${[...hidden].join('|')}`
    console.log(`same: ${hidden.size} things hidden in Twinsen's house are told under the mouse`)
    point(5, 5)
  }
  // Beside a chair in Twinsen's house, or on the floor of LBA1's prison.
  const [spot, other] = old ? [[250, 230], [310, 260]] : [[460, 283], [560, 340]]
  let before = now()
  key(W)
  if (!said().includes('Way in') || !line().startsWith('Click')) return `W asks for no place: ${line()}`
  key(ESCAPE)
  if (said().includes('Way in') || !said().includes('Stand still')) return 'Escape does not cancel that'
  key(P)
  const alone = now()
  key(W)
  drag(spot)
  if (!said().includes('Take away') || !said().includes('Stand still')) return `a click puts nobody there: ${said().join('|')}`
  key(P)
  if (said().includes('Take away') || !same(now(), alone)) return 'P leaves Twinsen or somebody else where they were'
  key(W)
  key(ENTER)
  if (!said().includes('Take away')) return 'Enter puts nobody at the way in'
  before = now()
  key(Q)
  if (same(now(), before)) return 'Q does not turn him'
  key(W)
  key(W)
  drag(spot)
  before = now()
  drag(spot, [spot[0] + 20, spot[1] + 10], other)
  if (same(now(), before)) return 'Twinsen cannot be dragged'
  // With him there a script says so, and what ran is answered.
  const answered = () => said().some(t => /^(yes|no)(, |$)/.test(t))
  for (let i = 0; i < 8 && !answered(); i++) {
    key(S)
    for (let i = 0; i < 2 && !said().includes('Part 1'); i++) { key(L); wait(0) }
    wait(400)
  }
  if (!answered()) return `no answers in: ${said().join('|')}`
  key(ESCAPE)
  key(A)
  key(W)
  if (said().includes('Take away')) return 'W does not take him away'
  // From room to room, until somebody speaks.
  let spoke = 0, heard = 0
  for (let room = 0; room < (old ? 120 : 148) && heard < 2; room++, key(NEXT)) {
    for (let i = 0; i < 40 && !speaking(); i++) wait(50)
    if (!speaking()) continue
    spoke++
    const here = line()
    if (sounds.given()) return `a voice begins by itself in: ${here}`
    before = now()
    wait(200)
    if (!same(now(), before)) return `not all wait for who speaks in: ${here}`
    if (said().includes('Voices')) {
      key(V)
      if (!said().includes('Quiet') || !sounds.given()) return `V lets nobody be heard in: ${here}`
      heard++
      key(V)
      if (sounds.given()) return `V again leaves the voice on in: ${here}`
      key(V)
    }
    for (let i = 0; i < 20 && speaking(); i++) key(SPACE)
    if (speaking() || sounds.given()) return `Space does not go on in: ${here} ${said().slice(-8).join("|")} ${!!sounds.given()}`
    if (said().includes('Quiet')) key(V)
  }
  if (heard < 2) return `only ${heard} of ${spoke} who speak are heard`
  console.log(`same: Twinsen can be put in a room of ${old ? 'LBA1' : 'LBA2'}, dragged, turned and taken away, ${spoke} times all wait while somebody speaks, and nobody is heard unasked`)
}

let failed = 0
const temporary = mkdtempSync(join(tmpdir(), 'page-'))
/** A speaker whose sound is where the clock is. It gives nothing but the last thing it was given. */
function tape(now) {
  let given = null, at = 0, since = null
  return {
    given: () => given,
    play(wav) { given = wav; at = 0; since = now(); return 1 },
    heard: () => since === null ? at : at + (now() - since) / 1000,
    hold() { at = this.heard(); since = null },
    go(id, seconds) { at = seconds; since = now() },
    hush() { given = null; since = null },
  }
}
/** The page's program with a screen of its own, what is on that, and a clock to turn. `large` are the files with films, and `music` those with music. */
function begin(files, large = [], music = []) {
  let clock = 0, shown = [], last = 0, shape = { width: 1024, height: 710, scale: 2 }
  const all = new Map(files), films = large.length ? reels(large) : null, songs = music.length ? tunes(music) : null
  for (const [path, list] of [...films?.lists ?? [], ...songs?.lists ?? []]) all.set(path, list)
  const images = new Map()
  const screen = {
    size: () => shape,
    measure: (text, points) => text.length * points / 2,
    metrics: points => [points * 0.8, points * 0.2, 0, points * 0.7],
    image(id, rgba, w, h) { id ||= ++last; images.set(id, { rgba: rgba.slice(), w, h }); return id },
    present(things) {
      // Its box is as high as a line, or more. The toolkit once began to count the size in other parts of a point.
      const wrong = things.find(t => t.kind === 'text' && !(t.size >= 10 && t.size <= t.rect[3]))
      if (wrong) throw Error(`"${wrong.text}" is ${wrong.size} points high in a box of ${wrong.rect[3]}`)
      shown = things
    },
    fullscreen() {},
  }
  const sounds = tape(() => clock)
  const heard = speaker(() => clock)
  const viewer = open(module, all, screen, sounds, () => clock, films?.films, songs?.side, makeFlows(heard.make, () => clock))
  // What is asked of the films is there by the next frame.
  const frame = () => { viewer.frame(); films?.run(); songs?.run() }
  frame()
  return {
    films, sounds, frame, songs, heard,
    /** A picture that is this wide on the screen, in points. */
    image: (wide, high) => { const t = shown.find(t => t.kind === 'image' && t.rect[2] === wide && (!high || t.rect[3] === high)); return t && { ...images.get(t.id), rect: t.rect } },
    /** Pressed at the first point and let go at the last, all of them in the window. */
    drag(...points) {
      for (const [i, [x, y]] of points.entries()) { viewer.post(i ? EVENT.move : EVENT.down, 0, x * EVENT_UNITS, y * EVENT_UNITS); frame() }
      viewer.post(EVENT.up, 0, ...points.at(-1).map(n => n * EVENT_UNITS))
      frame()
    },
    point(x, y) { viewer.post(EVENT.move, 0, x * EVENT_UNITS, y * EVENT_UNITS); frame() },
    key(code) { viewer.post(EVENT.key, 0, code, code); frame() },
    resize(width, height) { shape = { width, height, scale: 2 }; frame(); frame() },
    said: () => shown.filter(t => t.kind === 'text').map(t => t.text),
    wait(ms) { clock += ms; frame(); frame() },
    view: () => images.get(shown.find(t => t.kind === 'image' && t.rect[2] === 984)?.id),
  }
}
/** How many pixels of a picture on the page aren't what the desktop has there. What it covers with something else is left out. */
function different(mine, theirs, covered = () => false) {
  let count = 0
  const [left, top] = mine.rect.map(n => Math.round(n * 2))
  for (let y = 0; y < mine.h; y++) for (let x = 0; x < mine.w; x++) {
    const at = (y * mine.w + x) * 4, from = ((y + top) * theirs.w + x + left) * theirs.n
    if (mine.rgba[at + 3] === 255 && !covered(x, y) && [0, 1, 2].some(i => mine.rgba[at + i] !== theirs.out[from + i])) count++
  }
  return count
}
/** What the sheet calls the films, by their own names. */
const TITLES = new Map([...readFileSync(join(root, 'reels_titles.blood'), 'utf8').matchAll(/\("([A-Z0-9_]+)", "([^"]+)"\)/g)].map(m => [m[1], m[2]]))

/** The sheet's stills, and an open film ten seconds in, with its sound, pause, skips and the next one. Says what is wrong. */
function cinema(page, dir, group) {
  const { key, said, wait, frame, image, films, sounds } = page
  const line = () => said().find(t => /\.$/.test(t)) ?? ''
  const shot = (...what) => {
    const to = join(temporary, 'film.png')
    execFileSync(join(root, 'build/viewer'), [...what.map(w => w === '' ? to : w), dir])
    return png(to)
  }
  const SPACE = 32, LEFT = 63234, HOME = 63273, NEXT = 46
  key(49 + group)
  // The chosen one's small picture has a clock of its own, and it stands still here.
  const before = films.read.bytes
  const names = films.lists.flatMap(([, list]) => new TextDecoder().decode(list).trim().split('\n').map(line => line.split('\t')[0])).filter(Boolean).map(n => TITLES.get(n) ?? n)
  const there = () => names.filter(n => said().includes(n)).length
  for (let i = 0; i < 1000 && there() < names.length; i++) frame()
  if (there() < names.length) return `${there()} stills of ${names.length}`
  if (films.read.bytes - before > LOOK_BYTES * names.length) return `${films.read.bytes - before} bytes read for the stills`
  const sheet = shot('--shot', '', 'Films', '0'), stills = image(SHEET)
  if (!stills) return 'no sheet'
  // Names lie over the sheet, below the stills, and the chosen one's frame around it.
  const wrong = different(stills, sheet)
  if (wrong) return `${wrong} pixels of the stills`
  // Not all are ten seconds long, but this one is, in both games.
  for (let i = 0; i < LONG_FILM; i++) key(RIGHT)
  key(ENTER)
  wait(16)
  wait(16)
  if (sounds.given() !== films.films.wav() || !sounds.given()) return 'the speaker did not get the sound'
  wait(3000)
  if (!line().includes('0:03 of')) return `after 3 seconds: ${line()}`
  key(SPACE)
  wait(1000)
  if (!line().includes('0:03 of') || !line().includes('Paused')) return `held: ${line()}`
  key(HOME)
  key(RIGHT)
  key(RIGHT)
  key(RIGHT)
  key(LEFT)
  wait(0)
  const film = image(FILM)
  const theirs = shot('--explore', '', 'Films', String(LONG_FILM))
  if (!film) return 'no picture'
  const off = different(film, theirs)
  if (off) return `${off} pixels of the open film, ${line()}`
  key(SPACE)
  wait(1000)
  const first = line()
  key(NEXT)
  wait(16)
  wait(16)
  if (line() === first || !line().includes('0:00 of')) return `the next one: ${line()}`
  key(ESCAPE)
  wait(16)
  if (sounds.given()) return 'Escape left the sound on'
  if (said().some(t => / of \d+:\d\d\./.test(t))) return `closed, it still says: ${line()}`
  // Gone before it is there.
  key(ENTER)
  key(ESCAPE)
  wait(16)
  if (sounds.given() || !said().includes('Films')) return 'a film came after Escape'
  console.log(`same: the stills and an open film of ${dir.split('/').at(-1)}, "${first}"`)
}

/** The end credits 13 seconds in, by the clock, as there is no music here, and then held. Says what is wrong. */
function finale(page, dir) {
  const { key, said, wait, image } = page
  const line = () => said().find(t => /\.$/.test(t)) ?? ''
  key(49 + [...new Set(said())].filter(t => SETS[t]).indexOf('Films'))
  if (line() !== 'Credits.') return `opened: ${line()}`
  key(ENTER)
  wait(0)
  wait(0)
  wait(13010)
  key(32)
  wait(1000)
  const mine = image(CREDITS), to = join(temporary, 'credits.png')
  if (!mine || !line().includes('0:13 of') || !line().includes('Paused')) return `${mine ? '' : 'no picture, '}${line()}`
  execFileSync(join(root, 'build/viewer'), ['--explore', to, 'Credits', '0', dir])
  const off = different(mine, png(to))
  if (off) return `${off} pixels`
  const held = line()
  key(ESCAPE)
  wait(16)
  if (line() !== 'Credits.') return `closed: ${line()}`
  console.log(`same: the end credits of ${dir.split('/').at(-1)}, "${held}"`)
}
/** In LBA1, `M` in a room whose music is on the CD, in one whose is MIDI, and in the one without any, and back. Says what is wrong. */
function ownMusic({ key, said, wait }) {
  const line = () => said().find(t => /\.$/.test(t)) ?? ''
  const groups = [...new Set(said())].filter(t => SETS[t])
  let at = 0
  key(49 + groups.indexOf('Rooms'))
  for (const [room, piece] of [[2, 'Track 6'], [33, 'MIDI 12'], [119, '']]) {
    for (; at < room; at++) key(RIGHT)
    key(ENTER)
    wait(100)
    const here = line()
    if (!here.toLowerCase().includes(`room ${room + 1}`)) return `not room ${room + 1}: ${here}`
    if (said().includes('Music') !== (piece !== '')) return `room ${room + 1} ${piece ? 'has no' : 'has'} music`
    key(109)
    for (let i = 0; i < 10; i++) wait(50)
    if (!line().startsWith(piece || here)) return `M in room ${room + 1} gave: ${line()}`
    if (piece) { key(ESCAPE); wait(100) }
    if (line() !== here) return `Escape gave: ${line()}, not: ${here}`
    key(ESCAPE)
    wait(100)
  }
  console.log("same: M leads from LBA1's rooms to their music, on the CD or MIDI, and Escape back; the room without any has none")
}
/** The sheet's waves, and pieces that are played, held, skipped in and left for a room and back. Says what is wrong. */
function concert(page, dir, game, theirs, first = READ[game][0]) {
  const { key, said, wait, frame, image, songs, heard } = page
  const line = () => said().find(t => /\.$/.test(t)) ?? ''
  const shot = (...what) => { const to = join(temporary, 'tune.png'); execFileSync(join(root, 'build/viewer'), [...what.map(w => w === '' ? to : w), dir]); return png(to) }
  const SPACE = 32, HOME = 63273, NEXT = 46, R = 114, M = 109, WAVE = [944, 128]
  const names = songs.lists.flatMap(([, list]) => new TextDecoder().decode(list).trim().split('\n').map(line => line.split('\t'))).filter(p => p.length > 1)
  const groups = [...new Set(said())].filter(t => SETS[t])
  const group = 49 + groups.indexOf('Sounds')
  key(group)
  // Its sets are in a row there, and the key goes from one to the next.
  for (const set of SETS.Sounds.slice(1)) if (said().includes(set)) key(group)
  const there = () => names.filter(([, name, called]) => said().includes(called || name)).length
  for (let i = 0; i < 300 && there() < names.length; i++) frame()
  if (there() < names.length) return `${there()} waves of ${names.length}`
  // One wave after the other comes, until nothing changes any more.
  // Without LBA1's CD the same are drawn as with it.
  const drawn = first === READ[game][0]
  let stills = null
  for (let still = 0; still < (drawn ? 10 : 1);) {
    frame()
    const now = image(SHEET)
    still = stills && now && Buffer.compare(now.rgba, stills.rgba) === 0 ? still + 1 : 0
    stills = now
  }
  if (!stills) return 'no sheet'
  const wrong = drawn ? different(stills, shot('--shot', '', 'Music', '0')) : 0
  if (wrong) return `${wrong} pixels of the waves`
  const index = names.findIndex(([n]) => Number(n) === first)
  for (let i = 0; i < index; i++) key(RIGHT)
  /** Whether what the speaker has played last is the piece at that moment, and so long. */
  const plays = (number, near, least) => {
    const some = heard.heard(heard.last()).at(-1), piece = theirs.get(number)
    if (!some || some.length < least * piece.rate * piece.channels) return `the speaker has played ${some?.length ?? 0} samples of piece ${number}`
    if (find(some, piece, Math.round(near * piece.rate)) < 0) return `the speaker plays something else than piece ${number} from ${near} s on, or with a gap`
  }
  const pass = seconds => { for (let i = 0; i < seconds * 20; i++) wait(50) }
  key(ENTER)
  pass(3)
  let bad = plays(first, 0, 2.5)
  if (bad) return bad
  if (!/0:0[23] of/.test(line())) return `after 3 seconds: ${line()}`
  key(SPACE)
  pass(1)
  const held = line()
  pass(1)
  if (line() !== held || !held.includes('Paused')) return `held: ${line()}`
  key(HOME)
  key(RIGHT)
  key(RIGHT)
  wait(0)
  const wave = image(...WAVE)
  if (!wave) return 'no wave'
  const off = different(wave, shot('--explore', '', 'Music', String(index)))
  if (off) return `${off} pixels of the open piece's wave, ${line()}`
  key(SPACE)
  pass(2)
  if ((bad = plays(first, 10, 1.5))) return `after a jump ${bad}`
  // To a room that plays it, and back to where it was.
  const before = line()
  key(R)
  wait(100)
  if (line() === before || !heard.contexts.every(c => c.closed)) return `R gave ${line()}, or the music went on`
  key(ESCAPE)
  pass(2)
  if ((bad = plays(first, 12, 1.5))) return `back from a room ${bad}`
  // To a room again that begins with music itself, to that, and back over both. Not every place that plays it does.
  let aside = 0
  for (let i = 0; i < 40 && !aside; i++) {
    key(R)
    wait(100)
    const room = line()
    if (said().includes('Music') && said().includes('Script')) {
      aside++
      key(M)
      pass(0.5)
      if (line() === room) return `M does nothing in: ${room}`
      key(ESCAPE)
      wait(100)
      if (line() !== room) return `Escape from a room's music gave: ${line()}, not: ${room}`
    }
    key(ESCAPE)
    pass(0.5)
    if (line().split('.')[0] !== before.split('.')[0]) return `Escape from ${room} gave: ${line()}, not: ${before}`
  }
  const was = line()
  key(NEXT)
  pass(1)
  if (line() === was || !line().includes('0:00 of') && !line().includes('0:01 of')) return `the next one: ${line()}`
  if (heard.contexts.filter(c => !c.closed).length !== 1) return 'more than one speaker is open'
  key(ESCAPE)
  wait(16)
  // Gone before it is there.
  key(ENTER)
  key(ESCAPE)
  pass(0.5)
  if (!heard.contexts.every(c => c.closed)) return 'Escape left the music on'
  // To the end of the last, which stays there.
  for (let i = 0; i < names.length; i++) key(RIGHT)
  key(ENTER)
  pass(0.5)
  for (let i = 0; i < 100 && !line().includes('The end.'); i++) { key(RIGHT); wait(300) }
  if (!line().includes('The end.')) return `the last one's end: ${line()}`
  console.log(`same: ${drawn ? 'the waves' : 'the wave of one'} of the ${names.length} pieces of ${dir.split('/').at(-1)}${drawn ? ' and of an open one' : ''}, and what the speaker is given as it plays, without a gap: from its start, after a jump, and back from a room${aside ? ', and from its music to that' : ''}; "${before}"`)
}

const only = ['--music', '--lines', '--lives', '--copies'].includes(process.argv[2])
for (const dir of process.argv[2] === '--lines' ? process.argv.slice(3) : []) {
  const page = begin(await read(await pick(under(dir)), () => {})), groups = [...new Set(page.said())].filter(t => SETS[t])
  const bad = speak(page, groups.indexOf('Sounds'))
  if (bad) { failed++; console.log(`DIFFERENT: lines that are heard: ${bad}`) }
}
for (const dir of process.argv[2] === '--lives' ? process.argv.slice(3) : []) {
  const page = begin(await read(await pick(under(dir)), () => {})), groups = [...new Set(page.said())].filter(t => SETS[t])
  const bad = live(page, groups.indexOf('Rooms'), !groups.includes('Islands'))
  if (bad) { failed++; console.log(`DIFFERENT: lives in rooms: ${bad}`) }
  const lost = follow(begin(await read(await pick(under(dir)), () => {})), groups.indexOf('Rooms'))
  if (lost) { failed++; console.log(`DIFFERENT: the story from room to room: ${lost}`) }
  const far = campaign(begin(await read(await pick(under(dir)), () => {})))
  if (far) { failed++; console.log(`DIFFERENT: the campaign: ${far}`) }
  const blank = cards(begin(await read(await pick(under(dir)), () => {})))
  if (blank) { failed++; console.log(`DIFFERENT: the cards of places: ${blank}`) }
  const worse = groups.includes('Islands') && listen(begin(await read(await pick(under(dir)), () => {})), groups.indexOf('Islands'))
  if (worse) { failed++; console.log(`DIFFERENT: lives on islands: ${worse}`) }
}
// Two folders with the same game, in the second with its CD in a folder of its own: the page finds as much in both.
if (process.argv[2] === '--copies') {
  const [whole, apart] = await Promise.all(process.argv.slice(3).map(dir => pick(under(dir))))
  const listed = picked => ['voices', 'films', 'music'].map(what => (what === 'voices' ? picked.filter(([p]) => p.includes('/VOX/')) : picked[what]).map(([path, { size }]) => `${path} ${size}`).sort())
  const [all, found] = [listed(whole), listed(apart)]
  const bad = ['voices', 'films', 'music'].filter((_, i) => !all[i].length || all[i].join() !== found[i].join())
  if (bad.length) { failed++; console.log(`DIFFERENT: with the CD in another folder: ${bad.join(', ')}`) } else console.log(`same: ${all.map(l => l.length).join(', ')} files with voices, films and music on the web page, with the CD in another folder`)
}
for (const dir of process.argv[2] === '--music' ? process.argv.slice(3) : []) {
  const picked = await pick(under(dir)), files = await read(picked, () => {}), game = picked.music[0]?.[0][1] === '1' ? 1 : 2
  const theirs = samples(game, dir, READ[game])
  const bad = !picked.music.length ? 'no files with it' : readWhole(game, dir, picked.music, theirs) ?? concert(begin(files, [], picked.music), dir, game, theirs)
  if (bad) { failed++; console.log(`DIFFERENT: music: ${bad}`) }
  if (game !== 1) continue
  const lost = ownMusic(begin(files, [], picked.music))
  if (lost) { failed++; console.log(`DIFFERENT: rooms with music: ${lost}`) }
  // LBA1 without its CD has notes for all of its music.
  const bare = join(temporary, 'lba1-without-cd'), number = READ[1].at(-1)
  mkdirSync(bare)
  for (const { file: { at } } of under(dir)) if (/^[^/]*\.(HQR|OPL)$/i.test(basename(at))) symlinkSync(resolve(at), join(bare, basename(at)))
  const own = await pick(under(bare)), worse = own.music.length !== 2 ? `${own.music.length} files with notes` : concert(begin(await read(own, () => {}), [], own.music), bare, 1, samples(1, bare, [number]), number)
  if (worse) { failed++; console.log(`DIFFERENT: music without the CD: ${worse}`) }
}
for (const dir of only ? [] : process.argv.slice(2)) {
  const picked = await pick(under(dir)), files = await read(picked, () => {})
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
  // Without the large files the row for films has the credits alone, and with them all else is as it was.
  const shown = finale(begin(files), dir)
  if (shown) { failed++; console.log(`DIFFERENT: the credits: ${shown}`) }
  if (picked.films.length) {
    const page = begin(files, picked.films)
    const rows = [...new Set(page.said())].filter(t => SETS[t])
    const bad = !rows.includes('Films') ? 'no row for them' : cinema(page, dir, rows.indexOf('Films')) ?? compare(said().includes('Islands') ? 2 : 1, dir, picked.films) ?? shownBy(begin(files, picked.films))
    if (bad) { failed++; console.log(`DIFFERENT: films: ${bad}`) }
  }
  // A game with a holomap starts with it open.
  if (said().includes('Holomap')) {
    // LBA1 has no islands to fly over.
    const wrong = (said().includes('Islands') ? travel : visit)(begin(files))
    if (wrong) failed++
    const astray = aside(begin(files), said().includes('Islands'))
    if (astray) failed++
    console.log(astray ? `DIFFERENT: a model from a room of the holomap: ${astray}` : 'same: Escape leads from a model to the room it was opened from, and on to the holomap')
    console.log(wrong ? `DIFFERENT: a journey on the holomap: ${wrong}` : 'same: every way back from a journey on the holomap leads to what was left')
    key(27)
  }
  // Shadows and words are one text each, so a group's row is its place among those with their number.
  const groups = [...new Set(said())].filter(t => SETS[t])
  const alone = groups.includes('Islands') && meet(begin(files), groups.indexOf('Islands'))
  if (alone) { failed++; console.log(`DIFFERENT: people on an island: ${alone}`) }
  const whole = groups.includes('Islands') && crashed(begin(files))
  if (whole) { failed++; console.log(`DIFFERENT: an island follows the story: ${whole}`) }
  const lost = follow(begin(files), groups.indexOf('Rooms'))
  if (lost) { failed++; console.log(`DIFFERENT: the story from room to room: ${lost}`) }
  const settled = groups.includes('Islands') && settle(begin(files), groups.indexOf('Islands'))
  if (settled) { failed++; console.log(`DIFFERENT: Twinsen on an island: ${settled}`) }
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
      // So are a room's words in its corner, an island's, and the holomap's.
      if (tab === 'Rooms' && y < 72 && x < 1100 || tab === 'Islands' && y < 72 && x < 930 || tab === 'Holomap' && y < 72 && x < 300) continue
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
