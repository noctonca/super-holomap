// The music. A program of its own reads it, `tunes.wasm`, on a thread of its own, as films.js has it for the films. `ask` is the
// viewer's side and `serve` the thread's, and `flows` plays what comes. scripts/page_test.mjs runs all three.
import { load, answer } from './desk.js'

const FIND = 1, OPEN = 2, GO = 3, MORE = 4, SHAPE = 5, CLOSE = 6
const END = 2
/** So many seconds are read ahead of what the viewer has taken, and the most that it takes at once. */
const AHEAD = 1, MOST = 8192
const STOPPED = 'What reads the music has stopped'

/** The viewer's side. `send` takes a message to the thread, and `take` one from it. The rest is what web.blood asks for. */
export function ask(send) {
  let count = 0, why = '', broken = false, wanted = null, coming = null, open = null, drawing = ''
  // What came of each piece's shape, and what of that is new.
  const shapes = new Map()
  /** A piece whose samples come: those that did, and how many the thread may read, from the last jump on. */
  const piece = (id, size) => ({ id, size, jump: 0, some: [], end: false, taken: 0, asked: 0 })
  const further = p => {
    const step = p.size.rate * p.size.channels * AHEAD
    if (p.asked - p.taken > step / 2) return
    p.asked = p.taken + step
    send({ kind: 'more', id: p.id, jump: p.jump, until: p.asked })
  }
  return {
    take({ kind, id, jump, ...more }) {
      if (kind === 'broken') {
        broken = true
        if (wanted) wanted.answer = { state: 2, why: STOPPED }
      } else if (kind === 'opened' || kind === 'refused') {
        if (id !== wanted?.id) return
        wanted.answer = kind === 'opened' ? { state: 1, ...more } : { state: 2, ...more }
        // Its first samples come before the viewer knows that it is open.
        if (kind === 'opened') coming = piece(id, more)
      } else if (kind === 'samples') {
        const p = [open, coming].find(p => p?.id === id && p.jump === jump)
        if (!p) return
        if (more.samples.length) p.some.push(more.samples)
        p.end ||= more.end
      } else if (kind === 'shape') shapes.set(more.key, { ...more, fresh: true })
    },
    /** 0 while it is being opened, then once 1 with its size, or 2 if it can't be. */
    open(game, number) {
      const key = `${game} ${number}`
      if (wanted?.key !== key) {
        wanted = { id: ++count, key, answer: broken ? { state: 2, why: STOPPED } : null }
        if (!broken) send({ kind: 'open', id: wanted.id, game, number })
      }
      const { answer } = wanted
      if (!answer) return { state: 0 }
      wanted = null
      if (answer.state === 2) why = answer.why
      else { open = coming; coming = null; further(open) }
      return answer
    },
    why: () => why,
    go(at) {
      if (!open) return
      Object.assign(open, { jump: open.jump + 1, some: [], end: false, taken: 0, asked: 0 })
      send({ kind: 'go', id: open.id, jump: open.jump, at })
      further(open)
    },
    /** The next samples, or null if there are none yet, or none at all at the end. */
    more() {
      if (!open || broken) return []
      const [first] = open.some
      if (!first) return open.end ? [] : null
      const some = first.subarray(0, MOST)
      if (some.length === first.length) open.some.shift(); else open.some[0] = first.subarray(MOST)
      open.taken += some.length
      if (!open.end) further(open)
      return some
    },
    close() { wanted = coming = open = null; send({ kind: 'close' }) },
    /** What is new of a piece's shape, or null. Asks for more of it, and no longer for that of another. */
    shape(game, number) {
      const key = `${game} ${number}`, last = shapes.get(key)
      if (broken && !last?.whole) { why = STOPPED; return { state: 2 } }
      if (drawing !== key && !last?.whole) { drawing = key; send({ kind: 'shape', key, game, number }) }
      if (!last?.fresh) return null
      last.fresh = false
      if (last.why !== undefined) { why = last.why; return { state: 2 } }
      return { state: 1, ...last }
    },
  }
}

/** The thread's side, as `serve` in films.js. */
export function serve(module, files, read, tell, now) {
  let heard = null
  const program = load(module, 'tunes_start', files, read, now, (bytes, say) => {
    const samples = (at, count) => new Int16Array(bytes(at, count * 2).slice().buffer)
    return {
      desk_tunes(game, at, size) { heard.push([`/${game}/TUNES`, bytes(at, size).slice()]) },
      desk_opened(rate, channels, len) { heard = { rate: Number(rate), channels: Number(channels), len: Number(len) } },
      desk_refused(at, size) { heard = { why: say(at, size) } },
      desk_samples(at, count) { heard = { samples: samples(at, count) } },
      desk_shape(at, count, peaks, room) { heard = { size: [...new BigUint64Array(bytes(at, count * 8).slice().buffer)].map(Number), peaks: samples(peaks, room) } },
    }
  })
  let want = null, close = false, go = null, open = null, jump = 0, given = 0, until = 0, end = true, shape = null, turns = 0
  const have = (...what) => { heard = null; return program.have(...what) }
  return {
    lists() { heard = []; program.have(FIND); return heard },
    take({ kind, ...what }) {
      if (kind === 'open') want = what
      else if (kind === 'close') { want = go = null; close = true; end = true }
      else if (kind === 'shape') shape = what
      // What was asked of a piece that isn't open any more doesn't count.
      else if (what.id !== open) return
      else if (kind === 'go') { go = what.at; ({ jump } = what); given = until = 0; end = false }
      else if (what.jump === jump) ({ until } = what)
    },
    turn() {
      if (close) { close = false; open = null; have(CLOSE) }
      if (want) {
        const { id, game, number } = want
        want = null
        have(OPEN, game, number)
        if (heard?.rate === undefined) tell({ kind: 'refused', id, why: heard?.why ?? '' })
        else {
          // It is read ahead before the viewer asks, which is some frames later.
          open = id; go = null; jump = given = 0; end = false; until = heard.rate * heard.channels * AHEAD
          tell({ kind: 'opened', id, ...heard })
        }
      } else if (!end && (go !== null || given < until)) {
        if (go !== null) { have(GO, go); go = null }
        end = have(MORE) === END
        given += heard.samples.length
        tell({ kind: 'samples', id: open, jump, end, samples: heard.samples })
      } else if (shape) {
        const { key, game, number } = shape, whole = have(SHAPE, game, number) === 1
        if (heard?.why !== undefined) { tell({ kind: 'shape', key, why: heard.why, whole: true }); shape = null } else {
          // It grows in steps that can be seen, not in each turn.
          if (whole || turns++ % 4 === 0) tell({ kind: 'shape', key, ...heard, whole })
          if (whole) shape = null
        }
      }
      return close || want !== null || !end && (go !== null || given < until) || shape !== null
    },
    memory: program.memory,
  }
}

answer('tunes.wasm', serve, message => postMessage(message, [message.samples?.buffer, message.peaks?.buffer].filter(Boolean)))

/** A sound that has just been given starts this many seconds later, so that its start isn't in the past by then. */
const LEAD = 0.03
/** A browser that lets nothing be heard doesn't move its clock. After so many seconds the viewer is told that there is no speaker. */
const PATIENCE = 2

/**
 * The speaker for sound that comes bit by bit: each bit is a buffer of its own, which the browser's own clock starts when the one
 * before it ends. `make(rate)` gives an AudioContext, whose samples are as many a second as the piece's, so that every bit
 * starts on a sample. `now` is a clock in milliseconds that always moves.
 */
export function flows(make, now) {
  const all = new Map()
  let last = 0, refused = false
  const quiet = one => {
    for (const { node } of one.bits) { node.onended = null; try { node.stop() } catch {} ; node.disconnect() }
    Object.assign(one, { bits: [], next: 0, given: 0, done: 0 })
  }
  return {
    open(rate, channels) {
      if (refused) return 0
      let context
      try { context = make(rate) } catch { return 0 }
      const one = { context, rate, channels, bits: [], next: 0, given: 0, done: 0, on: false, moved: null, at: -1 }
      context.suspend().catch(() => {})
      all.set(++last, one)
      return last
    },
    give(id, samples) {
      const one = all.get(id), count = samples.length / (one?.channels ?? 1)
      if (!one || !count) return
      const { context, rate, channels } = one
      const buffer = context.createBuffer(channels, count, rate)
      for (let c = 0; c < channels; c++) {
        const to = buffer.getChannelData(c)
        for (let i = 0; i < count; i++) to[i] = samples[i * channels + c] / 32768
      }
      const node = context.createBufferSource()
      node.buffer = buffer
      node.connect(context.destination)
      // In samples of the context's clock. Only the first, or one that comes too late, isn't right behind the one before.
      const first = Math.ceil((context.currentTime + LEAD) * rate)
      const start = one.bits.length && one.next >= context.currentTime * rate ? one.next : first
      const bit = { node, start, from: one.given, count }
      node.onended = () => { node.disconnect(); one.bits = one.bits.filter(b => b !== bit || b === one.bits.at(-1)) }
      node.start(start / rate)
      one.bits.push(bit)
      one.next = start + count
      one.given += count
    },
    run(id) {
      const one = all.get(id)
      if (!one) return false
      one.on = true
      one.moved = null
      one.context.resume().catch(() => {})
      return true
    },
    hold(id) {
      const one = all.get(id)
      if (one) { one.on = false; one.context.suspend().catch(() => {}) }
    },
    cut(id) {
      const one = all.get(id)
      if (one) { quiet(one); this.hold(id) }
    },
    /** How many moments have been heard, or -1 if there is no speaker after all. */
    at(id) {
      const one = all.get(id)
      if (!one) return -1
      const { context, rate } = one
      if (one.moved === null || context.currentTime !== one.at) { one.at = context.currentTime; one.moved = now() }
      if (one.on && now() - one.moved > PATIENCE * 1000) { refused = true; return -1 }
      // What the browser has worked out is heard a little later.
      const time = (context.currentTime - (context.outputLatency || 0)) * rate
      for (const { start, from, count } of one.bits) if (time >= start) one.done = Math.max(one.done, from + Math.min(time - start, count))
      return Math.floor(one.done)
    },
    close(id) {
      const one = all.get(id)
      if (!one) return
      quiet(one)
      one.context.close().catch(() => {})
      all.delete(id)
    },
    /** Nothing is heard until it is called again, without the program knowing. */
    rest(still) { for (const { on, context } of all.values()) if (on) (still ? context.suspend() : context.resume()).catch(() => {}) },
    end() { for (const id of [...all.keys()]) this.close(id) },
    /** The user did something, after which a browser may let sound be heard. */
    again() { refused = false },
  }
}
