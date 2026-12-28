// The films. A program of its own reads them, `films.wasm`, on a thread of its own, so the viewer never waits for a
// file or a frame. `ask` is the viewer's side of it and `serve` the thread's; they only send each other messages, so
// scripts/page_test.mjs can run both. This file is also what the thread starts with, see its end.

/** What a film is opened as: whole and with its sound, or only its beginning. */
const WHOLE = 0
const FIND = 1, OPEN = 2, SOUND = 3, SHOW = 4, CLOSE = 5
const text = new TextDecoder(), code = new TextEncoder()

/** The viewer's side. `send` takes a message to the thread, and `take` one from it. The rest is what web.blood asks for. */
export function ask(send) {
  // For each place: what is being opened, the film that is open, and what is known of its picture.
  const places = [0, 1].map(() => ({ wanted: null, key: '', answer: null, open: 0, sent: null, at: null, picture: null }))
  let count = 0, why = '', sound = null, broken = false
  return {
    take({ kind, place, id, ...more }) {
      if (kind === 'broken') {
        broken = true
        for (const p of places) if (p.wanted !== null) p.answer = { state: 2, why: 'What reads the films has stopped' }
        return
      }
      const p = places[place]
      if (kind === 'opened' || kind === 'refused') {
        if (id !== p.wanted) return
        p.answer = kind === 'opened' ? { state: 1, ...more } : { state: 2, ...more }
        if (kind === 'refused') return
        Object.assign(p, { open: id, sent: null, at: null, picture: null })
        if (place === WHOLE) sound = null
      } else if (id === p.open) {
        if (kind === 'sound') sound = more.wav
        else {
          p.at = more.us
          // One that wasn't fetched yet is still the last when nothing came after it.
          if (more.pixels) p.picture = more
        }
      }
    },
    /** 0 while it is being opened, then once 1 with its times, or 2 if it can't be. */
    open(place, game, slot) {
      const p = places[place], key = `${game} ${slot}`
      if (p.wanted === null || p.key !== key) {
        Object.assign(p, { wanted: ++count, key, answer: broken ? { state: 2, why: 'What reads the films has stopped' } : null })
        if (!broken) send({ kind: 'open', place, id: p.wanted, game, slot })
      }
      if (!p.answer) return { state: 0 }
      const { answer } = p
      Object.assign(p, { wanted: null, answer: null })
      if (answer.state === 2) why = answer.why
      return answer
    },
    why: () => why,
    /** 0 while it is being made, then 1, or 2 without any. */
    sound: () => broken ? 2 : sound === null ? 0 : sound.size || sound.length ? 1 : 2,
    wav: () => sound,
    /** 0 while the picture for that moment is being read, 1 if it is the last one given, 2 with it, 3 with an earlier one. */
    show(place, us) {
      const p = places[place]
      if (broken) return { state: 1 }
      if (p.sent !== us) {
        p.sent = us
        send({ kind: 'show', place, id: p.open, us })
      }
      const { picture } = p
      p.picture = null
      return picture ? { state: p.at === us ? 2 : 3, picture } : { state: p.at === us ? 1 : 0 }
    },
    close(place) {
      Object.assign(places[place], { wanted: null, answer: null, open: 0, sent: null, at: null, picture: null })
      if (place === WHOLE) sound = null
      send({ kind: 'close', place })
    },
  }
}

class Stay {}

/**
 * The thread's side. `files` is a Map from "/1/LBA.DOT" and the like to what `read(file, from, to)` takes, which gives
 * those bytes at once; each has a `size`. `tell` takes a message to the viewer. After `take`, `turn` does some of what
 * there is to do, and is false once there is nothing.
 */
export function serve(module, files, read, tell, now) {
  let e, call = null, asked = [], heard = null
  // For each place: which film is open, and what is still to be done.
  const places = [0, 1].map(place => ({ place, open: 0, want: null, close: false, sound: false, us: null }))
  const bytes = (at, size) => new Uint8Array(e.memory.buffer, at >>> 0, size >>> 0)
  const say = (at, size) => text.decode(bytes(at, size))
  const names = (at, size) => {
    const dir = `${say(at, size)}/`
    return code.encode([...files.keys()].filter(p => p.startsWith(dir) && !p.slice(dir.length).includes('/')).map(p => p.slice(dir.length)).join('\n'))
  }
  const env = {
    desk_size: (at, size) => BigInt(files.get(say(at, size))?.size ?? -1),
    desk_read(path, size, from, to, room) {
      try {
        const got = read(files.get(say(path, size)), Number(from), Number(from) + (room >>> 0))
        if (got.length !== room >>> 0) return 0
        bytes(to, room).set(got)
        return 1
      } catch { return 0 }
    },
    desk_list_size: (at, size) => names(at, size).length,
    desk_list(at, size, to, room) { bytes(to, room).set(names(at, size)) },
    desk_now: () => BigInt(Math.round(now() * 1e6)),
    desk_asked(at, room) { new BigUint64Array(e.memory.buffer, at >>> 0, room >>> 0).set(asked.map(BigInt)) },
    desk_reels(game, at, size) { heard.push([`/${game}/FILMS`, bytes(at, size).slice()]) },
    desk_opened(us, whole) { heard = { us: Number(us), whole: Number(whole) } },
    desk_refused(at, size) { heard = { why: say(at, size) } },
    desk_sound(at, size) { heard = bytes(at, size).slice() },
    desk_picture(pixels, pixelCount, palette, paletteCount) { heard = { pixels: bytes(pixels, pixelCount).slice(), palette: bytes(palette, paletteCount).slice() } },
    desk_stay(turn) {
      call = e.__indirect_function_table.get(turn)
      // As in core.js: what the program has open is on this call's stack, which is left as it is.
      throw new Stay()
    },
  }
  e = new WebAssembly.Instance(module, { env }).exports
  e.__wasm_call_ctors?.()
  try { e.reels_start() } catch (x) { if (!(x instanceof Stay)) throw x }
  /** Has the program do one thing. Gives whether it is done, and then what came of it is in `heard`. */
  const have = (...what) => { asked = [...what, 0, 0, 0, 0].slice(0, 5); heard = null; return call(0) === 1 }

  function step(p) {
    const { place } = p
    if (p.close) { p.close = false; have(CLOSE, place) }
    if (p.want) {
      const { id, game, slot } = p.want
      p.want = null
      have(OPEN, place, game, slot)
      if (heard?.us === undefined) tell({ kind: 'refused', place, id, why: heard?.why ?? '' })
      else {
        Object.assign(p, { open: id, us: null, sound: place === WHOLE })
        tell({ kind: 'opened', place, id, ...heard })
      }
    } else if (p.sound) {
      if (have(SOUND)) { p.sound = false; tell({ kind: 'sound', place, id: p.open, wav: heard }) }
    } else if (p.us !== null) {
      const { us } = p
      if (have(SHOW, place, 0, 0, us)) { p.us = null; tell({ kind: 'picture', place, id: p.open, us, ...heard }) }
    }
    return p.close || p.want || p.sound || p.us !== null
  }
  return {
    /** Which films there are, as files for the viewer. */
    reels() { heard = []; asked = [FIND, 0, 0, 0, 0]; call(0); return heard },
    take({ kind, place, id, game, slot, us }) {
      const p = places[place]
      if (kind === 'open') p.want = { id, game, slot }
      else if (kind === 'close') Object.assign(p, { open: 0, want: null, close: true, sound: false, us: null })
      // Only the last moment asked for counts.
      else if (id === p.open) p.us = us
    },
    turn: () => places.map(step).some(Boolean),
    /** How much memory the program has taken, which it never gives back. */
    memory: () => e.memory.buffer.byteLength,
  }
}

// Only a thread has this way to read a part of a file at once.
if (typeof FileReaderSync !== 'undefined') {
  const reader = new FileReaderSync(), next = new MessageChannel()
  let films = null, going = false
  const post = message => {
    if (message.kind === 'sound') message.wav = new Blob([message.wav], { type: 'audio/wav' })
    postMessage(message, message.pixels ? [message.pixels.buffer, message.palette.buffer] : [])
  }
  // Between two turns the thread hears what else is asked for.
  next.port1.onmessage = () => {
    try { going = films.turn() } catch (x) { console.error(x); films = null; going = false; post({ kind: 'broken' }) }
    if (going) next.port2.postMessage(0)
  }
  addEventListener('message', async ({ data }) => {
    if (data.kind === 'files') {
      try {
        const module = await WebAssembly.compileStreaming(fetch(new URL('films.wasm', import.meta.url)))
        films = serve(module, new Map(data.files), (file, from, to) => new Uint8Array(reader.readAsArrayBuffer(file.slice(from, to))), post, () => performance.now())
        post({ kind: 'reels', lists: films.reels() })
      } catch (x) { console.error(x); films = null; post({ kind: 'reels', lists: [] }) }
      return
    }
    if (!films) return
    films.take(data)
    if (!going) { going = true; next.port2.postMessage(0) }
  })
}
