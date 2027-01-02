// The browser's side of the viewer: a canvas for its window, and the keys, the mouse and the sounds.
import { open } from './core.js'
import { EVENT, EVENT_UNITS, KEYS, REPEAT, WHEEL_PRECISE } from './toolkit.js'
import { copies, read, dropped } from './files.js'
import { keep, kept, forget, last as lastOpen, bytes } from './shelf.js'
import { ask } from './films.js'
import { ask as askTunes, flows as makeFlows } from './tunes.js'

const FONT = 'Zilla Slab'
/** Where the story guide was left. */
const GUIDE = 'super-holomap-guide'
/** The smallest window the viewer is laid out for. In a smaller one it is drawn smaller. */
const WIDTH = 1024, HEIGHT = 710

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
  present(things, hand) {
    canvas.style.cursor = hand ? 'pointer' : ''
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
  keep(text) { try { localStorage.setItem(GUIDE, text) } catch {} },
  kept() { try { return localStorage.getItem(GUIDE) ?? '' } catch { return '' } },
  /** The program asks for the list of games. */
  games() { asked = true },
  fullscreen() {
    const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
    done?.catch(() => {})
  },
}

const playing = new Map()
let sound = 0
/** Holds everything that is heard, without the program knowing, or lets it go on. */
function rest(still) {
  for (const one of playing.values()) {
    if (still) { one.held = !one.audio.paused; one.audio.pause() } else if (one.held) one.start()
  }
  flows.rest(still)
}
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

/** Hands over what the user does, until `signal` says that it is enough. Nothing while the list of games is there. */
function listen(all, signal) {
  const post = (...event) => { if (document.body.className === 'open') all(...event) }
  const mods = e => (e.metaKey ? 1 : 0) | (e.shiftKey ? 2 : 0) | (e.altKey ? 4 : 0) | (e.ctrlKey ? 8 : 0)
  const at = e => { const { small } = size(); return [Math.round(e.clientX / small * EVENT_UNITS), Math.round(e.clientY / small * EVENT_UNITS)] }
  const pointer = (name, kind) => canvas.addEventListener(name, e => {
    if (kind !== EVENT.move && e.button !== 0) return
    if (kind === EVENT.down) canvas.setPointerCapture(e.pointerId)
    post(kind, mods(e), ...at(e))
  }, { signal })
  pointer('pointermove', EVENT.move)
  pointer('pointerdown', EVENT.down)
  pointer('pointerup', EVENT.up)
  canvas.addEventListener('wheel', e => {
    e.preventDefault()
    const step = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? innerHeight : 1
    // A trackpad moves by small steps and to all sides, a wheel by large ones. Pinching is a wheel with Ctrl.
    const precise = !e.ctrlKey && e.deltaMode === 0 && (e.deltaX !== 0 || Math.abs(e.deltaY) < 50)
    post(EVENT.move, 0, ...at(e))
    post(EVENT.scroll, precise ? WHEEL_PRECISE : 0, Math.round(-e.deltaX * step * EVENT_UNITS), Math.round(-e.deltaY * step * EVENT_UNITS))
  }, { passive: false, signal })
  addEventListener('keydown', e => {
    if (document.body.className !== 'open') return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const code = KEYS[e.key] ?? (e.key.length === 1 ? e.key.toLowerCase().codePointAt(0) : 0)
    if (!code) return
    e.preventDefault()
    post(EVENT.key, mods(e) | (e.repeat ? REPEAT : 0), code, code)
  }, { signal })
  addEventListener('blur', () => post(EVENT.blur, 0, 0, 0), { signal })
  const resized = () => { const { width, height } = size(); post(EVENT.resize, 0, width * EVENT_UNITS, height * EVENT_UNITS) }
  addEventListener('resize', resized, { signal })
  resized()
  return resized
}

const say = (text, bad = false) => { $('said').textContent = text; $('said').className = bad ? 'bad' : '' }
const program = WebAssembly.compileStreaming(fetch('viewer.wasm'))
program.catch(() => {})
let busy = false, asked = false
/** What is open: `ids` of its copies, and how to go on with it or end it. */
let running = null
/** All copies that there are to choose from, and which is chosen of each game. */
let shelf = []
const chosen = {}

/** Starts the program that reads the films or the music, on a thread of its own, and gives `ask`'s side of it and the lists of them. */
async function start(script, ask, files, signal) {
  if (!files.length) return { lists: [] }
  const worker = new Worker(new URL(script, import.meta.url), { type: 'module' })
  signal.addEventListener('abort', () => worker.terminate())
  const side = ask(message => worker.postMessage(message))
  const lists = await new Promise(done => {
    worker.onmessage = ({ data }) => { if (data.kind === 'lists') done(data.lists); else side.take(data) }
    // Everything else is there without it.
    worker.onerror = x => { console.error(x.message); side.take({ kind: 'broken' }); done([]) }
    worker.postMessage({ kind: 'files', files })
  })
  return { side, lists }
}

const picked = () => Object.values(chosen).map(id => shelf.find(c => c.id === id)).filter(Boolean)
const same = (a, b) => a.length === b.length && a.every(id => b.includes(id))

/** Opens what is chosen, or goes on with it if it is open already. */
async function launch() {
  const all = picked(), ids = all.map(c => c.id)
  if (!all.length) return
  if (running && same(running.ids, ids)) {
    await keepThem(all)
    return running.go()
  }
  const end = new AbortController()
  try {
    await keepThem(all)
    running?.end()
    const without = x => { console.error(x); return { lists: [] } }
    const large = [
      start('films.js', ask, all.flatMap(c => c.films), end.signal).catch(without),
      start('tunes.js', askTunes, all.flatMap(c => c.music), end.signal).catch(without),
    ]
    const files = await read(all.flatMap(c => c.files), part => say(`Reading your files, ${Math.round(part * 100)}%`))
    say('Opening them')
    await document.fonts.load(`700 20px "${FONT}"`)
    const module = await program
    const [films, tunes] = await Promise.all(large)
    for (const [path, list] of [...films.lists, ...tunes.lists]) files.set(path, list)
    await new Promise(done => setTimeout(done, 30))
    const viewer = open(module, files, screen, sounds, () => performance.now(), films.side, tunes.side, flows)
    files.clear()
    document.body.className = 'open'
    const resized = listen(viewer.post, end.signal)
    const one = running = {
      ids,
      go() {
        document.body.className = 'open'
        asked = false
        rest(false)
        resized()
        requestAnimationFrame(step)
      },
      end() {
        end.abort()
        for (const id of [...playing.keys()]) sounds.hush(id)
        flows.end()
        pictures.clear()
        if (running === one) running = null
      },
    }
    const step = () => {
      if (running !== one) return
      try {
        viewer.frame()
        if (!asked) return requestAnimationFrame(step)
        rest(true)
        list()
      } catch (x) { one.end(); stopped(x) }
    }
    lastOpen.set({ ...chosen })
    asked = false
    step()
  } catch (x) { end.abort(); stopped(x) }
}

/** Copies what isn't kept yet if that is wanted. What goes wrong is no reason not to open it: the list says it beside the copy. */
async function keepThem(all) {
  if (!$('keep').checked) return
  for (const copy of all) {
    if (copy.kept) continue
    try {
      const whole = await keep(copy, part => say(`Keeping ${GAMES[copy.game]} for next time, ${Math.round(part * 100)}%`))
      copy.kept = true
      copy.lost = whole ? '' : 'There was no room for its films and music.'
    } catch (x) {
      console.error(x)
      copy.lost = 'This browser has no room to keep it, or keeps nothing.'
    }
  }
}

const GAMES = [null, 'Little Big Adventure', 'Little Big Adventure 2']
const mb = n => n < 1e9 ? `${Math.max(1, Math.round(n / 1e6))} MB` : `${(n / 1e9).toFixed(1)} GB`

/** The page with the games that there are, each with its copies. */
function list(said = '') {
  document.body.className = ''
  const box = $('games')
  box.replaceChildren()
  for (const game of [1, 2]) {
    const all = shelf.filter(c => c.game === game)
    if (!all.length) continue
    box.append(Object.assign(document.createElement('h2'), { textContent: GAMES[game] }))
    for (const copy of all) {
      const row = Object.assign(document.createElement('div'), { className: 'copy' })
      const one = Object.assign(document.createElement('input'), { type: 'radio', name: `game${game}`, id: `copy${shelf.indexOf(copy)}`, checked: chosen[game] === copy.id })
      one.addEventListener('change', () => { chosen[game] = copy.id; list() })
      const label = Object.assign(document.createElement('label'), { htmlFor: one.id, textContent: copy.label })
      const has = [copy.films.length ? 'films' : 'no films', copy.music.length ? 'music' : 'no music', mb(bytes(copy)), copy.kept ? 'kept in this browser' : 'only for now', copy.lost ?? ''].filter(Boolean)
      label.append(Object.assign(document.createElement('small'), { textContent: has.join(', ') }))
      const away = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Remove' })
      away.setAttribute('aria-label', `Remove ${copy.label} from this page`)
      away.addEventListener('click', () => remove(copy))
      row.append(one, label, away)
      box.append(row)
    }
  }
  const some = shelf.length > 0, open = running && same(running.ids, picked().map(c => c.id))
  box.hidden = !some
  $('first').hidden = some
  $('go').hidden = !some
  $('go').textContent = open ? 'Go on' : 'Open'
  $('choose').textContent = some ? 'Add a game, or another copy of one' : "Choose your game's folder"
  say(said || (some ? 'Choose which copy of a game to open. Your own folders are never changed.' : 'Or drop the folder anywhere on this page.'))
}

/** Takes a copy off the list, and out of the browser if it is kept there. */
async function remove(copy) {
  if (busy) return
  busy = true
  try { if (copy.kept) await forget(copy.id) } catch (x) { console.error(x) }
  shelf = shelf.filter(c => c !== copy)
  if (chosen[copy.game] === copy.id) {
    const next = shelf.find(c => c.game === copy.game)
    if (next) chosen[copy.game] = next.id; else delete chosen[copy.game]
  }
  busy = false
  list()
}

/** Adds what is in a folder, and opens it with what there was of the other game. */
async function add(files) {
  // What was kept is read first, which takes a moment at the very beginning.
  await begun
  if (busy) return
  busy = true
  try {
    const found = await copies(files)
    if (!found.length) throw Error('No Little Big Adventure files were found there. Look for the folder that has RESS.HQR in it.')
    const games = new Set()
    for (const copy of found) {
      const at = shelf.findIndex(c => c.id === copy.id)
      // The same again: it stays kept, and this one may have more of it.
      if (at < 0) shelf.push(copy); else if (!shelf[at].kept || bytes(copy) > bytes(shelf[at])) shelf[at] = copy
      // The best comes first.
      if (!games.has(copy.game)) chosen[copy.game] = copy.id
      games.add(copy.game)
    }
    await launch()
  } catch (x) { stopped(x) }
  busy = false
}

function stopped(x) {
  console.error(x)
  asked = false
  list()
  say(x.message, true)
}

$('folder').addEventListener('change', e => {
  const files = [...e.target.files].map(file => ({ path: file.webkitRelativePath || file.name, file }))
  // The same folder can be chosen again.
  try { e.target.value = '' } catch {}
  add(files)
})
$('go').addEventListener('click', async () => {
  if (busy) return
  busy = true
  await launch()
  busy = false
})
$('games').addEventListener('submit', e => e.preventDefault())
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over') })
addEventListener('dragleave', () => document.body.classList.remove('over'))
addEventListener('drop', async e => {
  e.preventDefault()
  document.body.classList.remove('over')
  const files = await dropped([...e.dataTransfer.items])
  // It says how far it is where one can read it, and a folder without a game leaves what is open.
  if (running && document.body.className === 'open') { rest(true); list() }
  add(files)
})

// What was kept the last time opens by itself.
const begun = kept().then(async all => {
  shelf = [...all, ...shelf]
  if (!all.length) return
  $('keep').checked = true
  const ids = lastOpen.get()
  for (const copy of all) if (!chosen[copy.game] || copy.id === ids[copy.game]) chosen[copy.game] = copy.id
  list('Opening what you kept')
  busy = true
  await launch()
  busy = false
}).catch(x => console.warn(x))
