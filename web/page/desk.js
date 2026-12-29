// What the threads that read large files have in common: `films.js` and `tunes.js` each run a program of their own on it.

const text = new TextDecoder(), code = new TextEncoder()

class Stay {}

/**
 * Starts a program, by the export `start`. `files` is a Map from "/1/LBA.DOT" and the like to what `read(file, from, to)` takes,
 * which gives those bytes at once; each has a `size`. `more` gives what the program calls besides, for `bytes` and `say`.
 * What it gives has the program do one thing: what the call gives is the program's own answer.
 */
export function load(module, start, files, read, now, more) {
  let e, call = null, asked = []
  const bytes = (at, size) => new Uint8Array(e.memory.buffer, at >>> 0, size >>> 0)
  const say = (at, size) => text.decode(bytes(at, size))
  const names = (at, size) => {
    const dir = `${say(at, size)}/`
    const under = [...files.keys()].filter(p => p.startsWith(dir)).map(p => p.slice(dir.length).replace(/\/.*/, '/'))
    return code.encode([...new Set(under)].join('\n'))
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
    desk_stay(turn) {
      call = e.__indirect_function_table.get(turn)
      // As in core.js: what the program has open is on this call's stack, which is left as it is.
      throw new Stay()
    },
    ...more(bytes, say),
  }
  e = new WebAssembly.Instance(module, { env }).exports
  e.__wasm_call_ctors?.()
  try { e[start]() } catch (x) { if (!(x instanceof Stay)) throw x }
  return {
    have(...what) { asked = [...what, 0, 0, 0, 0].slice(0, 5); return call(0) },
    /** How much memory the program has taken, which it never gives back. */
    memory: () => e.memory.buffer.byteLength,
  }
}

/**
 * Has a thread answer the page, if this is one. It is sent the files, gives the lists that `begin` finds in them, and then takes what is
 * asked for. `begin(module, files, read, tell, now)` gives `lists`, `take` and `turn`, and `post` sends what it tells.
 */
export function answer(program, begin, post) {
  // Only a thread has this way to read a part of a file at once.
  if (typeof FileReaderSync === 'undefined') return
  const reader = new FileReaderSync(), next = new MessageChannel()
  let server = null, going = false
  let turns = 0
  // Between two turns the thread hears what else is asked for. Firefox lets a thread's messages to itself go first for as long as there
  // are any, so now and then it waits by the clock instead, which always takes a few ms.
  const again = () => { if (++turns % 4) next.port2.postMessage(0); else setTimeout(turn) }
  const turn = () => {
    try { going = server.turn() } catch (x) { console.error(x); server = null; going = false; postMessage({ kind: 'broken' }) }
    if (going) again()
  }
  next.port1.onmessage = turn
  addEventListener('message', async ({ data }) => {
    if (data.kind === 'files') {
      try {
        const module = await WebAssembly.compileStreaming(fetch(new URL(program, import.meta.url)))
        server = begin(module, new Map(data.files), (file, from, to) => new Uint8Array(reader.readAsArrayBuffer(file.slice(from, to))), post, () => performance.now())
        postMessage({ kind: 'lists', lists: server.lists() })
      } catch (x) { console.error(x); server = null; postMessage({ kind: 'lists', lists: [] }) }
      return
    }
    if (!server) return
    server.take(data)
    if (!going) { going = true; again() }
  })
}
