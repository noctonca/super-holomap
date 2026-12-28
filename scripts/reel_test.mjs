// Reads a film of LBA2 with the C library in WebAssembly, and compares frames of it with the program's:
// node scripts/reel_test.mjs VIDEO.HQR SLOT FILE, where FILE is what `reel frames` wrote.
import { readFileSync } from 'node:fs'

const [,, archive, slot, frames] = process.argv
const hqr = readFileSync(archive), at = hqr.readUInt32LE(slot * 4)
const film = hqr.subarray(at + 10, at + 10 + hqr.readUInt32LE(at))
const all = readFileSync(frames, 'utf8').split('film ').find(t => t.startsWith(`${slot} `)).trim().split('\n').slice(1)

const { instance: { exports: e } } = await WebAssembly.instantiate(readFileSync(new URL('../build/reel.wasm', import.meta.url)), {})
e.__wasm_call_ctors()
const room = size => {
  const p = e.blood_alloc(size, 16) >>> 0
  if (!p) throw new Error('no memory')
  return p
}
const [data, pixels, palette] = [room(film.length), room(64000), room(768)]
const bytes = (p, size) => new Uint8Array(e.memory.buffer, p, size)
const fnv = b => b.reduce((h, x) => BigInt.asUintN(64, (h ^ BigInt(x)) * 1099511628211n), 14695981039346656037n)
bytes(data, film.length).set(film)
let same = 0
for (const n of [1, 2, all.length >> 1, all.length]) {
  const got = e.film_read(data, film.length, n, pixels, 64000, palette, 768)
  const line = `${got - 1} ${fnv(bytes(pixels, 64000))} ${fnv(bytes(palette, 768))}`
  if (got !== n || !all[n - 1].startsWith(line)) throw new Error(`frame ${n - 1}: got ${line}, not ${all[n - 1]}`)
  same++
}
// Cut short, it is refused and nothing stops.
if (e.film_read(data, film.length >> 1, 1, pixels, 64000, palette, 768) !== -1) throw new Error('half a film was read')
console.log(`same: ${same} frames of film ${slot} in WebAssembly`)
