// The copies of the games that somebody keeps in this browser for the next time. They never leave it: this is the browser's own
// database, on this computer.

const NAME = 'super-holomap', COPIES = 'copies', FILES = 'files'
/** A copy that was only partly written and is older than this was given up, as when the page was closed meanwhile. */
const GIVEN_UP_MS = 24 * 60 * 60 * 1000
/** Some browsers never say that they keep nothing, such as one without a window. */
const OPENS_MS = 3000

let base = null
const wanted = request => new Promise((yes, no) => { request.onsuccess = () => yes(request.result); request.onerror = () => no(request.error) })

function opened() {
  base ??= new Promise((yes, no) => {
    const request = indexedDB.open(NAME, 1)
    request.onupgradeneeded = () => { request.result.createObjectStore(COPIES, { keyPath: 'id' }); request.result.createObjectStore(FILES) }
    request.onsuccess = () => yes(request.result)
    request.onerror = () => no(request.error)
    setTimeout(() => no(Error('the browser\'s database doesn\'t open')), OPENS_MS)
  })
  base.catch(() => { base = null })
  return base
}

/** Runs `work` with the two stores, and is done once all of it is written. */
async function change(work) {
  const db = await opened()
  await new Promise((yes, no) => {
    const all = db.transaction([COPIES, FILES], 'readwrite')
    all.oncomplete = yes
    all.onerror = all.onabort = () => no(all.error)
    work(all.objectStore(COPIES), all.objectStore(FILES))
  })
}

const partsOf = copy => [...copy.files, ...copy.films, ...copy.music]
/** How many bytes a copy has. A file that is there for its films and its music counts once. */
export const bytes = copy => [...new Map(partsOf(copy).map(([path, file]) => [path, file.size])).values()].reduce((a, b) => a + b, 0)

/**
 * Keeps a copy, saying how far it is from 0 to 1. What doesn't fit: first its films and music are left out, which are by far the most, and
 * then nothing is kept and it throws. Gives whether all of it is there.
 */
export async function keep(copy, progress = () => {}) {
  // Else a browser that runs out of room may throw all of it away. Some ask the user, who can take their time.
  navigator.storage?.persist?.().catch(() => false)
  const room = await navigator.storage?.estimate?.().then(e => e.quota - e.usage, () => Infinity) ?? Infinity
  const small = { ...copy, films: [], music: [] }
  for (const one of bytes(copy) < room ? [copy, small] : [small]) {
    try {
      await write(one, progress)
      return one === copy || !(copy.films.length + copy.music.length)
    } catch (x) {
      await forget(copy.id).catch(() => {})
      if (one === small) throw x
    }
  }
}

async function write(copy, progress) {
  const { id, game, label } = copy, names = list => list.map(([path]) => path)
  const meta = { id, game, label, files: names(copy.files), films: names(copy.films), music: names(copy.music), began: Date.now(), whole: false }
  await change(copies => copies.put(meta))
  const all = bytes(copy), gone = new Set()
  let done = 0
  for (const [path, file] of partsOf(copy)) {
    if (gone.has(path)) continue
    gone.add(path)
    // One out of a CD's image is no file of its own.
    const whole = file instanceof Blob ? file : new Blob([await file.arrayBuffer()])
    await change((_, files) => files.put(whole, `${id}|${path}`))
    done += file.size
    progress(done / all)
  }
  await change(copies => copies.put({ ...meta, whole: true }))
}

/** All copies that are there, as `copies` in files.js gives them, with `kept`. */
export async function kept() {
  const db = await opened(), out = []
  const read = () => db.transaction([COPIES, FILES]).objectStore(FILES)
  for (const meta of await wanted(db.transaction(COPIES).objectStore(COPIES).getAll())) {
    if (!meta.whole) {
      if (Date.now() - meta.began > GIVEN_UP_MS) await forget(meta.id)
      continue
    }
    const list = paths => Promise.all(paths.map(async path => [path, await wanted(read().get(`${meta.id}|${path}`))]))
    const copy = { id: meta.id, game: meta.game, label: meta.label, files: await list(meta.files), films: await list(meta.films), music: await list(meta.music), kept: true }
    if (partsOf(copy).every(([, file]) => file)) out.push(copy)
  }
  return out
}

export const forget = id => change((copies, files) => { copies.delete(id); files.delete(IDBKeyRange.bound(`${id}|`, `${id}|\uffff`)) })

/** Which copy of each game was open last, by the games' numbers. */
export const last = {
  get: () => { try { return JSON.parse(localStorage.getItem(NAME)) ?? {} } catch { return {} } },
  set: ids => { try { localStorage.setItem(NAME, JSON.stringify(ids)) } catch {} },
}
