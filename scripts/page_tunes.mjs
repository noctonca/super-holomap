// The music of the web page, for page_test.mjs: what reads it in WebAssembly against the desktop's reader, and a speaker that
// writes down what is played when.
import { openSync, readSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { performance } from 'node:perf_hooks'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ask, serve } from '../web/page/tunes.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
/** Read from start to end: of LBA1 a CD track and notes, and of LBA2 one of each way that a piece is kept. */
export const READ = { 1: [8, 12], 2: [6, 9, 17, 24] }
const PIECE_BYTES = 2 << 20, MEMORY = 128 << 20

/** Both sides of the music without a thread. `run` does all there is to do, and `turn` some of it. */
export function tunes(files) {
  const module = new WebAssembly.Module(readFileSync(join(root, 'build/page/tunes.wasm')))
  const open = new Map(), read = { largest: 0, gone: false }
  const piece = (file, from, to) => {
    if (read.gone) throw Error('gone')
    if (!open.has(file.at)) open.set(file.at, openSync(file.at))
    const out = new Uint8Array(to - from)
    read.largest = Math.max(read.largest, out.length)
    return out.subarray(0, readSync(open.get(file.at), out, 0, out.length, from))
  }
  let server
  const side = ask(message => server.take(message))
  server = serve(module, new Map(files), piece, message => side.take(message), () => performance.now())
  return { side, lists: server.lists(), run() { while (server.turn()); }, turn: () => server.turn(), memory: server.memory, read }
}

/** The desktop's samples of these pieces, by number. */
export function samples(game, dir, numbers) {
  const all = execFileSync(join(root, 'build/music'), ['samples', String(game), dir, ...numbers.map(String)], { maxBuffer: 1 << 28 }), out = new Map()
  for (let at = 0; at < all.length;) {
    const [number, rate, channels, count] = [0, 4, 8, 12].map(i => all.readUInt32LE(at + i))
    out.set(number, { rate, channels, all: new Int16Array(all.buffer.slice(all.byteOffset + at + 16, all.byteOffset + at + 16 + count * 2)) })
    at += 16 + count * 2
  }
  return out
}

const same = (a, b) => Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0

/** Reads pieces whole, and from the middle, and compares every sample. Says what is wrong. */
export function readWhole(game, dir, files, theirs) {
  const { side, run, memory, read } = tunes(files)
  let count = 0, slowest = 0
  const open = number => {
    side.open(game, number)
    const from = performance.now()
    run()
    slowest = Math.max(slowest, performance.now() - from)
    return side.open(game, number)
  }
  for (const number of READ[game]) {
    const { rate, channels, all } = theirs.get(number), opened = open(number)
    if (opened.state !== 1 || opened.rate !== rate || opened.channels !== channels || opened.len * channels !== all.length) return `piece ${number} gave ${JSON.stringify(opened)}`
    // All of it, and then after jumps back and forth, the last to its very end.
    for (const [from, most] of [[0, Infinity], [all.length * 0.7, 40000], [all.length * 0.2, 40000], [all.length - 3000, Infinity]]) {
      let at = Math.floor(from / channels) * channels
      const end = Math.min(all.length, at + most)
      if (at) side.go(at / channels)
      for (;;) {
        const some = side.more()
        if (!some) { run(); continue }
        if (!some.length) { if (at !== all.length) return `piece ${number} ends at ${at} of ${all.length}`; break }
        if (!same(some, all.subarray(at, at + some.length))) return `piece ${number}, near sample ${at}`
        at += some.length
        count += some.length
        if (at >= end && end < all.length) break
      }
    }
  }
  // One whose file has gone since is refused, and the last one goes on.
  side.go(0)
  run()
  read.gone = true
  const [first] = READ[game], refused = open(first)
  if (game === 2 && (refused.state !== 2 || !side.why().includes('could not be read'))) return `a file that is gone gave ${JSON.stringify(refused)}, ${side.why()}`
  if (game === 2 && !side.more()?.length) return 'the piece before was gone too'
  if (read.largest > PIECE_BYTES) return `${read.largest} bytes were read at once`
  if (memory() > MEMORY) return `${memory()} bytes of memory`
  console.log(`same: ${count} samples of ${READ[game].length} of LBA${game}'s pieces of music as the desktop reads them; the slowest open in ${Math.round(slowest)} ms, and at most ${memory() >> 20} MB of memory`)
}

/** A browser's speaker: contexts whose clock goes with `now` while they run, and that write down what they would play. */
export function speaker(now) {
  const contexts = []
  const make = rate => {
    let gone = 0, since = null
    const time = () => gone + (since === null ? 0 : (now() - since) / 1000)
    const context = {
      rate, played: [], closed: false, destination: {}, outputLatency: 0,
      get currentTime() { return time() },
      suspend: async () => { gone = time(); since = null },
      resume: async () => { since ??= now() },
      close: async () => { context.closed = true },
      createBuffer: (channels, count) => { const all = Array.from({ length: channels }, () => new Float32Array(count)); return { all, count, getChannelData: c => all[c] } },
      createBufferSource: () => {
        const node = { connect() {}, disconnect() {}, start(at) { node.at = at; context.played.push(node) }, stop() { node.stopped = time() } }
        return node
      },
    }
    contexts.push(context)
    return context
  }
  /** What one of them has played up to now, joined, or what is wrong with it: [moment on its clock, samples]. */
  const heard = context => {
    const parts = []
    for (const { at, buffer, stopped } of context.played) {
      const start = at * context.rate
      if (Math.abs(start - Math.round(start)) > 1e-5) throw Error(`a bit starts at sample ${start}`)
      const end = Math.round(Math.min(context.currentTime, stopped ?? Infinity) * context.rate) - Math.round(start)
      if (end <= 0) continue
      const count = Math.min(end, buffer.count), channels = buffer.all.length, some = new Int16Array(count * channels)
      for (let i = 0; i < some.length; i++) some[i] = buffer.all[i % channels][Math.floor(i / channels)] * 32768
      const last = parts.at(-1)
      if (last && last.start + last.count > Math.round(start)) throw Error('two bits at once')
      if (last && last.start + last.count === Math.round(start)) { last.some.push(some); last.count += count } else parts.push({ start: Math.round(start), count, some: [some] })
    }
    return parts.map(({ some }) => { const all = new Int16Array(some.reduce((n, s) => n + s.length, 0)); let at = 0; for (const s of some) { all.set(s, at); at += s.length } return all })
  }
  return { make, contexts, heard, last: () => contexts.at(-1) }
}

/** Where in a piece these samples are, near a moment of it, or -1. */
export function find(some, piece, near) {
  const { all, rate, channels } = piece
  for (let d = 0; d <= rate; d++) for (const at of [near + d, near - d]) {
    const i = at * channels
    if (i >= 0 && i + some.length <= all.length && all[i] === some[0] && all[i + 1] === some[1] && same(some, all.subarray(i, i + some.length))) return at
  }
  return -1
}
