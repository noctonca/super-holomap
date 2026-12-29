// The browser's side of the viewer: a canvas for its window, and the keys, the mouse and the sounds.
import { open, EVENT, WHEEL_PRECISE } from './core.js'
import { pick, read, dropped } from './files.js'
import { ask } from './films.js'
import { ask as askTunes, flows as makeFlows } from './tunes.js'

const FONT = 'Zilla Slab'
/** The smallest window the viewer is laid out for. In a smaller one it is drawn smaller. */
const WIDTH = 1024, HEIGHT = 710
const KEYS = {
  Tab: 9, Enter: 13, Backspace: 127, Escape: 27, ' ': 32, ArrowUp: 63232, ArrowDown: 63233, ArrowLeft: 63234, ArrowRight: 63235,
  Home: 63273, End: 63275, PageUp: 63276, PageDown: 63277,
}

const $ = id => document.getElementById(id)
const canvas = $('window'), ink = canvas.getContext('2d', { alpha: false })

function size() {
  const small = Math.min(1, innerWidth / WIDTH, innerHeight / HEIGHT)
  return { width: Math.round(innerWidth / small), height: Math.round(innerHeight / small), small, scale: devicePixelRatio * small }
}

/** `text` in lines no wider than `width`, in the font that is set. */
function wrap(text, width) {
  const lines = []
  for (const part of text.split('\n')) {
    let line = ''
    for (const word of part.split(' ')) {
      const longer = line ? `${line} ${word}` : word
      if (line && ink.measureText(longer).width > width) { lines.push(line); line = word } else line = longer
      // A word that is wider than the box goes on in the next line.
      while (line.length > 1 && ink.measureText(line).width > width) {
        let fits = line.length - 1
        while (fits > 1 && ink.measureText(line.slice(0, fits)).width > width) fits--
        lines.push(line.slice(0, fits))
        line = line.slice(fits)
      }
    }
    lines.push(line)
  }
  return lines
}

const pictures = new Map()
let last = 0
const screen = {
  size,
  image(id, rgba, w, h) {
    if (!id) id = ++last
    let to = pictures.get(id)
    if (!to || to.width !== w || to.height !== h) {
      to = Object.assign(document.createElement('canvas'), { width: w, height: h })
      pictures.set(id, to)
    }
    to.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0)
    return id
  },
  measure(text, points) {
    ink.font = `700 ${points}px "${FONT}"`
    return ink.measureText(text).width
  },
  metrics(points) {
    ink.font = `700 ${points}px "${FONT}"`
    const m = ink.measureText('H')
    return [m.fontBoundingBoxAscent, m.fontBoundingBoxDescent, 0, m.actualBoundingBoxAscent]
  },
  present(things) {
    const { width, height, scale } = size()
    const [w, h] = [Math.round(width * scale), Math.round(height * scale)]
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    ink.setTransform(scale, 0, 0, scale, 0, 0)
    // Pictures have two pixels to a point; where the screen has as many, each is one of its own.
    ink.imageSmoothingEnabled = scale !== 2
    for (const t of things) {
      const [x, y, tw, th] = t.rect
      ink.save()
      if (t.clip) { ink.beginPath(); ink.rect(...t.clip); ink.clip() }
      if (t.kind === 'image') {
        const from = pictures.get(t.id)
        if (from) ink.drawImage(from, x, y, tw, th)
      } else if (t.kind === 'box') {
        ink.fillStyle = t.fill
        ink.beginPath()
        ink.roundRect(x, y, tw, th, t.radius)
        ink.fill()
      } else {
        ink.font = `700 ${t.size}px "${FONT}"`
        ink.fillStyle = t.fill
        const [up, down] = screen.metrics(t.size)
        ink.textAlign = ['left', 'center', 'right'][t.align] ?? 'left'
        // A box with room for several lines holds words to wrap, from the top.
        const lines = th >= 2 * (up + down) ? wrap(t.text, tw) : [t.text]
        const top = th >= 2 * (up + down) ? y : y + (th - up - down) / 2
        lines.forEach((line, i) => ink.fillText(line, x + tw * [0, 0.5, 1][t.align], top + up + i * (up + down)))
      }
      ink.restore()
    }
  },
  fullscreen() {
    const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
    done?.catch(() => {})
  },
}

const playing = new Map()
let sound = 0
const sounds = {
  play(wav) {
    const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }))
    const one = { audio: new Audio(url), url, over: false }
    one.audio.onended = () => { one.over = true }
    // A film goes on without its sound where the browser won't have any.
    one.start = () => one.audio.play().catch(x => {
      if (x.name === 'AbortError') return
      if (wav instanceof Blob && !one.audio.muted) { one.audio.muted = true; one.start() } else one.over = true
    })
    one.start()
    playing.set(++sound, one)
    return sound
  },
  hold(id) { playing.get(id)?.audio.pause() },
  go(id, seconds) {
    const one = playing.get(id)
    if (!one) return
    one.over = false
    one.audio.currentTime = seconds
    one.start()
  },
  heard: id => { const one = playing.get(id); return !one || one.over ? -1 : one.audio.currentTime },
  hush(id) {
    const one = playing.get(id)
    one?.audio.pause()
    if (one) URL.revokeObjectURL(one.url)
    playing.delete(id)
  },
}

const flows = makeFlows(rate => new AudioContext({ sampleRate: rate, latencyHint: 'playback' }), () => performance.now())
for (const name of ['keydown', 'pointerdown']) addEventListener(name, () => flows.again(), { capture: true })

function listen(post) {
  const mods = e => (e.metaKey ? 1 : 0) | (e.shiftKey ? 2 : 0) | (e.altKey ? 4 : 0) | (e.ctrlKey ? 8 : 0)
  const at = e => { const { small } = size(); return [Math.round(e.clientX / small * 16), Math.round(e.clientY / small * 16)] }
  const pointer = (name, kind) => canvas.addEventListener(name, e => {
    if (kind !== EVENT.move && e.button !== 0) return
    if (kind === EVENT.down) canvas.setPointerCapture(e.pointerId)
    post(kind, mods(e), ...at(e))
  })
  pointer('pointermove', EVENT.move)
  pointer('pointerdown', EVENT.down)
  pointer('pointerup', EVENT.up)
  canvas.addEventListener('wheel', e => {
    e.preventDefault()
    const step = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? innerHeight : 1
    // A trackpad moves by small steps and to all sides, a wheel by large ones. Pinching is a wheel with Ctrl.
    const precise = !e.ctrlKey && e.deltaMode === 0 && (e.deltaX !== 0 || Math.abs(e.deltaY) < 50)
    post(EVENT.move, 0, ...at(e))
    post(EVENT.scroll, precise ? WHEEL_PRECISE : 0, Math.round(-e.deltaX * step * 16), Math.round(-e.deltaY * step * 16))
  }, { passive: false })
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const code = KEYS[e.key] ?? (e.key.length === 1 ? e.key.toLowerCase().codePointAt(0) : 0)
    if (!code) return
    e.preventDefault()
    post(EVENT.key, mods(e) | (e.repeat ? 16 : 0), code, code)
  })
  addEventListener('blur', () => post(EVENT.blur, 0, 0, 0))
  const resized = () => { const { width, height } = size(); post(EVENT.resize, 0, width * 16, height * 16) }
  addEventListener('resize', resized)
  resized()
}

const say = (text, bad = false) => { $('said').textContent = text; $('said').className = bad ? 'bad' : '' }
const program = WebAssembly.compileStreaming(fetch('viewer.wasm'))
program.catch(() => {})
let busy = false

/** Starts the program that reads the films or the music, on a thread of its own, and gives `ask`'s side of it and the lists of them. */
async function start(script, ask, files) {
  if (!files.length) return { lists: [] }
  const worker = new Worker(new URL(script, import.meta.url), { type: 'module' })
  const side = ask(message => worker.postMessage(message))
  const lists = await new Promise(done => {
    worker.onmessage = ({ data }) => { if (data.kind === 'lists') done(data.lists); else side.take(data) }
    // Everything else is there without it.
    worker.onerror = x => { console.error(x.message); side.take({ kind: 'broken' }); done([]) }
    worker.postMessage({ kind: 'files', files })
  })
  return { side, lists }
}

async function show(chosen) {
  if (busy) return
  busy = true
  try {
    const picked = await pick(chosen)
    if (!picked.length) throw Error('No Little Big Adventure files were found there. Look for the folder that has RESS.HQR in it.')
    const without = x => { console.error(x); return { lists: [] } }
    const large = [start('films.js', ask, picked.films).catch(without), start('tunes.js', askTunes, picked.music).catch(without)]
    const files = await read(picked, part => say(`Reading your files, ${Math.round(part * 100)}%`))
    say('Opening them')
    await document.fonts.load(`700 20px "${FONT}"`)
    const module = await program
    const [films, tunes] = await Promise.all(large)
    for (const [path, list] of [...films.lists, ...tunes.lists]) files.set(path, list)
    await new Promise(done => setTimeout(done, 30))
    const viewer = open(module, files, screen, sounds, () => performance.now(), films.side, tunes.side, flows)
    files.clear()
    document.body.className = 'open'
    listen(viewer.post)
    const step = () => {
      try {
        viewer.frame()
        requestAnimationFrame(step)
      } catch (x) { stopped(x) }
    }
    step()
  } catch (x) { stopped(x) }
  busy = false
}

function stopped(x) {
  console.error(x)
  document.body.className = ''
  say(x.message, true)
}

$('folder').addEventListener('change', e => show([...e.target.files].map(file => ({ path: file.webkitRelativePath || file.name, file }))))
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over') })
addEventListener('dragleave', () => document.body.classList.remove('over'))
addEventListener('drop', async e => {
  e.preventDefault()
  document.body.classList.remove('over')
  if (document.body.className === 'open') return
  show(await dropped([...e.dataTransfer.items]))
})
