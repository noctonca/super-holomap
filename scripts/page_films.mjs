// The films of the web page, for page_test.mjs: what reads them in WebAssembly against the desktop's own player.
import { existsSync, openSync, readSync, readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { performance } from 'node:perf_hooks'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ask, serve } from '../web/page/films.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
/** Of LBA1 all are played, and of LBA2 the longest, which has a voice, and after it another. */
const PLAYED = { 1: [], 2: ['INTRO', 'BALDINO'] }
/** Of the changes on the screen, one in so many is compared. */
const EACH = 5
/** The most that may be read to find the films and show their stills, for each film, and the largest piece at once. */
const LOOK_BYTES = 5 << 20, PIECE_BYTES = 2 << 20
const MEMORY = 256 << 20

/** FNV-1a of 64 bits, in four numbers of 16, as text. */
export function fnv(bytes) {
  let a = 0x2325, b = 0x8422, c = 0x9ce4, d = 0xcbf2
  for (const byte of bytes) {
    a ^= byte
    // Times 2^40 + 0x1b3.
    const w = a * 0x1b3, x = b * 0x1b3 + (w >>> 16), y = c * 0x1b3 + (x >>> 16) + (a << 8), z = d * 0x1b3 + (y >>> 16) + (b << 8)
    a = w & 65535; b = x & 65535; c = y & 65535; d = z & 65535
  }
  return String((BigInt(d) << 48n) | (BigInt(c) << 32n) | (BigInt(b) << 16n) | BigInt(a))
}

/** Both sides of the films without a thread: `run` does all there is to do. `files` have the `at` they are at. */
export function reels(files) {
  const module = new WebAssembly.Module(readFileSync(join(root, 'build/page/films.wasm')))
  const open = new Map(), read = { bytes: 0, largest: 0, gone: false }
  const piece = (file, from, to) => {
    if (read.gone) throw Error('gone')
    if (!open.has(file.at)) open.set(file.at, openSync(file.at))
    const out = new Uint8Array(to - from)
    read.bytes += out.length
    read.largest = Math.max(read.largest, out.length)
    return out.subarray(0, readSync(open.get(file.at), out, 0, out.length, from))
  }
  let server
  const films = ask(message => server.take(message))
  server = serve(module, new Map(files), piece, message => films.take(message), () => performance.now())
  return { films, lists: server.lists(), run() { while (server.turn()); }, memory: server.memory, read }
}

/** Plays the films of a game and compares pictures and sound with the desktop's `reel play`. Says what is wrong. */
export function compare(game, dir, files) {
  const { films, lists, run, memory, read } = reels(files)
  const list = new TextDecoder().decode(lists[game - 1][1]).trim().split('\n').map(line => line.split('\t'))
  if (read.bytes > 4 << 20) return `${read.bytes} bytes were read to find the films`
  const to = mkdtempSync(join(tmpdir(), 'films-'))
  try {
    const out = execFileSync(join(root, 'build/reel'), ['play', String(game), dir, to, ...PLAYED[game]], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
    const played = out.toString().split('film ').slice(1).map(t => t.trim().split('\n').map(line => line.split(' ')))
    let count = 0, sound = 0, slowest = 0
    // In the order asked for, so the largest comes before another: then both are there for a moment.
    if (PLAYED[game].length) played.sort((x, y) => PLAYED[game].indexOf(x[0][0]) - PLAYED[game].indexOf(y[0][0]))
    for (const [[name, us], ...changes] of played) {
      const [, slot] = list.find(([n]) => n === name) ?? []
      if (slot === undefined) return `${name} was not found`
      films.open(0, game, slot)
      const from = performance.now()
      run()
      slowest = Math.max(slowest, performance.now() - from)
      const opened = films.open(0, game, slot)
      if (opened.state !== 1 || opened.us !== Number(us)) return `${name} gave ${JSON.stringify(opened)}, not ${us}`
      // Two of LBA1's have the game's music in theirs.
      const tune = join(to, `${name}.flute.wav`)
      const wav = readFileSync(existsSync(tune) ? tune : join(to, `${name}.wav`))
      if (films.sound() !== (wav.length ? 1 : 2) || Buffer.compare(films.wav(), wav)) return `the sound of ${name}`
      sound += Math.max(wav.length - 44, 0) / 4
      // Forwards, and then back to one near the start.
      const some = changes.filter((_, i) => i % EACH === 0)
      for (const [ms, pixels, palette] of [...some, some[1]]) {
        films.show(0, ms * 1000)
        run()
        const { state, picture } = films.show(0, ms * 1000)
        if (state !== 2 || fnv(picture.pixels) !== pixels || fnv(picture.palette) !== palette) return `${name} at ${ms} ms`
        count++
      }
    }
    // One whose file has gone since is refused, and the last one is still there.
    read.gone = true
    films.open(0, game, list[0][1])
    run()
    const refused = films.open(0, game, list[0][1])
    if (refused.state !== 2 || !films.why().includes('could not be read')) return `a file that is gone gave ${JSON.stringify(refused)}, ${films.why()}`
    films.show(0, 0)
    run()
    if (films.show(0, 0).state !== 2) return 'the film before was gone too'
    if (read.largest > PIECE_BYTES) return `${read.largest} bytes were read at once`
    if (memory() > MEMORY) return `${memory()} bytes of memory`
    console.log(`same: ${count} pictures of ${played.length} LBA${game} films, and all ${sound} moments of their sound; ${list.length} films found, the slowest open in ${Math.round(slowest)} ms, and at most ${memory() >> 20} MB of memory`)
  } finally { rmSync(to, { recursive: true }) }
}

export { LOOK_BYTES }
