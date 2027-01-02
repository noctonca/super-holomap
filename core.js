// The viewer's program in WebAssembly, and what it asks of a page. Nothing here knows a browser:
// `screen` does the drawing and `sounds` the playing, so scripts/page_test.mjs can run it as well.

import { QUAD, RUN, IMAGE, CLIP, DISPLAY, CLIP_INDEX, RUN_BANDED, RUN_UNITS } from './toolkit.js'

const text = new TextDecoder()

/** What is under the mouse and takes a click has this over it: `target` in viewer/widgets.blood. */
const TINT = 'rgba(7,71,83,0.60009765625)'

class Stay {}

/** A half-precision number. */
function half(bits) {
  const sign = bits & 0x8000 ? -1 : 1, power = bits >> 10 & 31, part = bits & 1023
  if (power === 0) return sign * part * 2 ** -24
  return sign * (1 + part / 1024) * 2 ** (power - 15)
}

/** The toolkit's colours are linear and multiplied by their alpha; a canvas wants neither. */
function css(view, at) {
  const alpha = half(view.getUint16(at + 6, true))
  if (alpha <= 0) return null
  const part = i => {
    const v = Math.min(1, half(view.getUint16(at + i * 2, true)) / alpha)
    return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))
  }
  return `rgba(${part(0)},${part(1)},${part(2)},${alpha})`
}

const rect = (view, at) => [0, 4, 8, 12].map(i => view.getFloat32(at + i, true))

/**
 * Starts the program with the user's files, a Map from "/1/RESS.HQR" and the like to bytes.
 * Gives `frame()`, which takes what was posted and draws, and `post(kind, mods, a, b)`. `films` is what `ask` in
 * films.js gives, and `tunes` that in tunes.js; without films or music they are never asked. `flows` plays the music.
 */
export function open(module, files, screen, sounds, now, films, tunes, flows) {
  let e, call = null, failure = null, points = false
  const events = []
  const bytes = (at, size) => new Uint8Array(e.memory.buffer, at >>> 0, size >>> 0)
  const say = (at, size) => text.decode(bytes(at, size))
  const nanoseconds = () => BigInt(Math.round(now() * 1e6))

  function present(...a) {
    const view = new DataView(e.memory.buffer)
    const [quads, quadCount, , , , , runs, runCount, words, , , , images, imageCount, clips] = a.map(v => v >>> 0)
    const clipOf = (at, indexed) => {
      if (!indexed) {
        const r = rect(view, at)
        return r.every(v => v === 0) ? null : r
      }
      const slot = view.getUint32(at, true)
      return slot === 0xffffffff ? null : rect(view, clips + slot * CLIP.size + CLIP.rect)
    }
    // Everything has a band; what is in a later one lies over what is in an earlier one.
    const things = []
    for (let i = 0; i < quadCount; i++) {
      const at = quads + i * QUAD.size, flags = view.getUint32(at + QUAD.flags, true)
      const fill = css(view, at + QUAD.fill)
      if (fill) things.push({ band: flags >> 8 & 255, order: 0, kind: 'box', rect: rect(view, at + QUAD.rect), clip: clipOf(at + QUAD.clip, flags & CLIP_INDEX.quad), radius: half(view.getUint16(at + QUAD.radii, true)), fill })
    }
    for (let i = 0; i < imageCount; i++) {
      const at = images + i * IMAGE.size, flags = view.getUint32(at + IMAGE.flags, true)
      things.push({ band: flags >> 8 & 255, order: 1, kind: 'image', rect: rect(view, at + IMAGE.rect), clip: clipOf(at + IMAGE.clip, flags & CLIP_INDEX.image), id: view.getUint32(at + IMAGE.image, true) })
    }
    for (let i = 0; i < runCount; i++) {
      const at = runs + i * RUN.size, align = view.getUint8(at + RUN.align), size = view.getUint32(at + RUN.byte_len, true)
      if (!size) continue
      const [r, g, b, alpha] = bytes(at + RUN.rgba, 4)
      things.push({
        band: align & RUN_BANDED ? view.getUint32(at + RUN.clip + 4, true) & 255 : 0, order: 2, kind: 'text',
        rect: rect(view, at + RUN.rect), clip: clipOf(at + RUN.clip, align & CLIP_INDEX.run), align: align & 3,
        text: say(words + view.getUint32(at + RUN.byte_off, true), size), size: view.getUint16(at + RUN.size_milli, true) / RUN_UNITS,
        fill: `rgba(${r},${g},${b},${alpha / 255})`,
      })
    }
    things.sort((x, y) => x.band - y.band || x.order - y.order)
    screen.present(things, points || things.some(t => t.kind === 'box' && t.fill === TINT))
    return 1n
  }

  const file = (at, size) => files.get(say(at, size))
  const env = {
    page_size: (at, size) => BigInt(file(at, size)?.length ?? -1),
    page_read(at, size, to, room) { bytes(to, room).set(file(at, size)) },
    page_now: nanoseconds,
    // The film's sound has never been in the program, which only knows that there is one.
    page_play: (at, size) => sounds.play(size >>> 0 === 4 && say(at, size) === 'FILM' ? films.wav() : bytes(at, size).slice()),
    page_hold: id => sounds.hold(id),
    page_go: (id, seconds) => sounds.go(id, seconds),
    page_film_open(place, game, slot, at) {
      const { state, us, whole } = films.open(place, game, slot)
      if (state === 1) new BigUint64Array(e.memory.buffer, at >>> 0, 2).set([BigInt(us), BigInt(whole)])
      return state
    },
    page_film_wrong: (at, room) => new TextEncoder().encodeInto(films.why(), bytes(at, room)).written,
    page_film_sound: () => films.sound(),
    page_film_show(place, us, pixels, pixelRoom, palette, paletteRoom) {
      const { state, picture } = films.show(place, Number(us))
      if (picture) {
        bytes(pixels, pixelRoom).set(picture.pixels)
        bytes(palette, paletteRoom).set(picture.palette)
      }
      return state
    },
    page_film_close: place => films.close(place),
    page_tune_open(game, number, at) {
      const { state, rate, channels, len } = tunes.open(game, number)
      if (state === 1) new BigUint64Array(e.memory.buffer, at >>> 0, 3).set([rate, channels, len].map(BigInt))
      return state
    },
    page_tune_wrong: (at, room) => new TextEncoder().encodeInto(tunes.why(), bytes(at, room)).written,
    page_tune_go: at => tunes.go(Number(at)),
    page_tune_more(at, room) {
      const some = tunes.more()
      if (!some) return 0
      new Int16Array(e.memory.buffer, at >>> 0, room >>> 0).set(some)
      return some.length || -1
    },
    page_tune_close: () => tunes?.close(),
    page_tune_shape(game, number, at, room, to, peakRoom) {
      const shape = tunes.shape(game, number)
      if (shape?.state === 1) {
        new BigUint64Array(e.memory.buffer, at >>> 0, room >>> 0).set([...shape.size, shape.whole ? 1 : 0].map(BigInt))
        new Int16Array(e.memory.buffer, to >>> 0, peakRoom >>> 0).set(shape.peaks)
      }
      return shape?.state ?? 0
    },
    page_flow_open: (rate, channels) => flows.open(rate, channels),
    page_flow_give: (id, at, count) => flows.give(id, new Int16Array(e.memory.buffer, at >>> 0, count >>> 0)),
    page_flow_run: id => flows.run(id) ? 1 : 0,
    page_flow_hold: id => flows.hold(id),
    page_flow_cut: id => flows.cut(id),
    page_flow_at: id => flows.at(id),
    page_flow_close: id => flows.close(id),
    page_heard: id => sounds.heard(id),
    page_hush: id => sounds.hush(id),
    page_event(at) {
      const next = events.shift()
      if (!next) return 0
      new Int32Array(e.memory.buffer, at >>> 0, 4).set(next)
      return 1
    },
    page_games: () => screen.games?.(),
    page_hand(on) { points = !!on },
    page_keep: (at, size) => screen.keep?.(say(at, size)),
    page_kept: (at, room) => new TextEncoder().encodeInto(screen.kept?.() ?? '', bytes(at, room)).written,
    page_failed(at, size) { failure = say(at, size) },
    page_stay(frame) {
      call = e.__indirect_function_table.get(frame)
      // The program's state is on this call's stack, so the call is left without being unwound.
      throw new Stay()
    },
    blood_ui_now_ns: nanoseconds,
    blood_ui_open: () => 1n,
    blood_ui_font: () => 1n,
    blood_ui_set_visible: () => 1n,
    blood_ui_set_min_size: () => 1n,
    blood_ui_close: () => 1n,
    blood_ui_present_frame: (host, ...rest) => present(...rest.slice(0, 16).map(Number)),
    blood_ui_measure_text: (host, at, size, points) => screen.measure(say(at, size), points),
    blood_ui_font_metrics(host, points, face, at, room) {
      new Float32Array(e.memory.buffer, at >>> 0, room).set(screen.metrics(points).slice(0, room))
      return 1n
    },
    blood_ui_image(host, id, at, size, w, h) { return BigInt(screen.image(Number(id), bytes(at, size), Number(w), Number(h))) },
    blood_ui_read_pixels() {
      const { width, height, scale } = screen.size()
      return BigInt(Math.round(width * scale)) << 32n | BigInt(Math.round(height * scale))
    },
    blood_ui_window_display(host, at) {
      const { width, height, scale } = screen.size()
      const out = new Float32Array(e.memory.buffer, at >>> 0, DISPLAY.size / 4).fill(0)
      out.set([0, 0, width, height], DISPLAY.frame / 4)
      out.set([0, 0, width, height], DISPLAY.visible / 4)
      out[DISPLAY.scale / 4] = scale
      return 1n
    },
    blood_ui_toggle_fullscreen() { screen.fullscreen(); return 1n },
  }
  // What the program can do without: focus rings, a clipboard, a menu bar and so on.
  for (const { name } of WebAssembly.Module.imports(module)) env[name] ??= name.startsWith('blood_ui_') ? () => 0n : undefined
  e = new WebAssembly.Instance(module, { env }).exports
  e.__wasm_call_ctors?.()
  try { e.web_start() } catch (x) { if (!(x instanceof Stay)) throw x }
  if (failure) throw Error(failure)
  if (!call) throw Error('The viewer stopped before it showed anything.')
  /** Where the program stopped, which it writes down before it does. */
  const place = () => {
    const at = e.__blood_last_trap_ptr?.() >>> 0
    if (!at) return ''
    const [kind, where, name, size] = new Uint32Array(e.memory.buffer, at, 4)
    return `trap ${kind} at ${where} in ${size && name + size < e.memory.buffer.byteLength ? say(name, size) : name}`
  }
  const frame = () => {
    try { call(0) } catch (x) { throw Error(`The viewer stopped on something it did not expect (${place() || x.message}).`, { cause: x }) }
  }
  return { frame, post: (...event) => { events.push(event) } }
}
