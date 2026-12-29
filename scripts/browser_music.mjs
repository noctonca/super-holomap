// Plays a piece of music on the real page in Firefox without a window, where nobody hears it, and compares what the browser's own audio
// gives out with the desktop's samples. By hand, as it takes some seconds of real time. Usage: browser_music.mjs GAME_DIR GAME NUMBER KEY...
// The keys lead to the piece, from the page's first screen, and the last one plays it.
import { withPage, wait } from './firefox.mjs'
import { samples } from './page_tunes.mjs'

const [dir, game, number, ...keys] = process.argv.slice(2)
const piece = samples(Number(game), dir, [Number(number)]).get(Number(number))
/** Puts a recorder between the page and the browser's speaker. */
const record = () => {
  const Real = window.AudioContext
  window.recorded = []
  window.AudioContext = class extends Real {
    #way = null
    get destination() {
      if (!this.#way) {
        const tap = this.createScriptProcessor(4096, 2, 2), all = []
        tap.onaudioprocess = ({ inputBuffer: b, outputBuffer: o }) => {
          const some = new Int16Array(b.length * 2)
          for (let c = 0; c < 2; c++) { const from = b.getChannelData(c); o.copyToChannel(from, c); for (let i = 0; i < b.length; i++) some[i * 2 + c] = Math.round(from[i] * 32768) }
          all.push(some)
        }
        tap.connect(super.destination)
        window.recorded.push(all)
        this.#way = tap
      }
      return this.#way
    }
  }
}
await withPage({ game: dir, shape: '1024x710', films: true, limit: 90000, before: record }, async ({ ask, run, context, choose }) => {
  await choose()
  await wait(1000)
  const CODES = { Enter: '\uE007', Right: '\uE014', Escape: '\uE00C', Space: ' ' }
  const press = async key => {
    const value = CODES[key] ?? key
    await ask('input.performActions', { context, actions: [{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value }, { type: 'keyUp', value }] }] })
  }
  for (const key of keys) { await press(key); await wait(300) }
  const frames = await run(`new Promise(done => { const at = [], f = t => { at.push(t); t - at[0] > 4000 ? done([Math.round((at.length - 1) / (t - at[0]) * 1000), Math.round(Math.max(...at.slice(1).map((t, i) => t - at[i])))].join(' ')) : requestAnimationFrame(f) }; requestAnimationFrame(f) })`)
  await press('Right')
  await wait(3000)
  const text = await run(`JSON.stringify(window.recorded.map(all => btoa(all.map(s => { let t = ''; for (const b of new Uint8Array(s.buffer)) t += String.fromCharCode(b); return t }).join(''))))`)
  const [all] = JSON.parse(text).map(t => { const b = Buffer.from(t, 'base64'); return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) })
  console.log(`${frames.split(' ')[0]} frames a second, the longest ${frames.split(' ')[1]} ms; ${all?.length / 2 / piece.rate} s recorded at ${piece.rate} a second`)
  // Silence parts the start from what comes after the jump. What is compared is as long as it goes on.
  const parts = []
  let from = -1, last = 0
  for (let i = 0; i <= all.length; i += 2) {
    const loud = i < all.length && (all[i] || all[i + 1])
    if (loud) { if (from < 0) from = i; last = i }
    else if (from >= 0 && (i === all.length || i - last > 200)) { if (last - from > piece.rate) parts.push([from, last + 2]); from = -1 }
  }
  for (const [a, b] of parts) {
    const some = all.slice(a, b)
    let where = -1
    for (let i = 0; i + some.length <= piece.all.length; i += 2) if (piece.all[i] === some[0] && piece.all[i + 1] === some[1] && piece.all[i + 2] === some[2] && some.every((v, k) => v === piece.all[i + k])) { where = i / 2; break }
    console.log(where < 0 ? `DIFFERENT: ${some.length / 2} moments` : `same: ${some.length / 2} moments from ${(where / piece.rate).toFixed(2)} s on, as the desktop reads them`)
  }
})
