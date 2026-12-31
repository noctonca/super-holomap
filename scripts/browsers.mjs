// Takes the real web page through a tour in each browser there is, all at the same time: an island, a room, a film and a piece of music, with
// their sound, and in Chrome full screen. Nobody hears it. Each step has to change the picture, and nothing may go wrong in the page.
// Usage: browsers.mjs OUT_DIR GAME GAME_DIR [firefox|chrome|safari...]. The pictures are in OUT_DIR/BROWSER, to be looked at.
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { wait } from './served.mjs'

/** Keeps every sound that the page starts. */
const LISTEN = `(() => {
  const Real = AudioContext, play = HTMLMediaElement.prototype.play
  window.heard = { files: [], flows: [] }
  window.AudioContext = class extends Real { constructor(...a) { super(...a); heard.flows.push(this) } }
  HTMLMediaElement.prototype.play = function () { if (!heard.files.includes(this)) heard.files.push(this); return play.call(this) }
  return true
})()`
const FILE = `(() => { const a = heard.files.at(-1); return a && !a.paused && !a.muted ? a.currentTime : -1 })()`
const FLOW = `(() => { const c = heard.flows.at(-1); return c?.state === 'running' ? c.currentTime : -1 })()`

const [out, game, dir, ...which] = process.argv.slice(2)
if (process.env.BROWSER) await tour(process.env.BROWSER)
else {
  const all = which.length ? which : ['firefox', 'chrome', 'safari']
  const codes = await Promise.all(all.map(name => new Promise(done => {
    mkdirSync(join(out, name), { recursive: true })
    const one = spawn(process.execPath, [fileURLToPath(import.meta.url), out, game, dir], { env: { ...process.env, BROWSER: name } })
    let said = ''
    for (const from of [one.stdout, one.stderr]) from.on('data', d => { said += d })
    one.on('exit', code => { console.log(said.trim().split('\n').map(l => `${name}: ${l}`).join('\n')); done(code) })
  })))
  process.exit(codes.every(c => c === 0) ? 0 : 1)
}

async function tour(name) {
  const { withPage } = await import(`./${name}.mjs`)
  // What is wrong in the page is said in a line of its own.
  let wrong = 0
  const log = console.log
  console.log = (...a) => { if (a[0] === 'page says:') wrong++; log(...a) }
  await withPage({ game: dir, shape: '1100x760', films: true, limit: 90000 }, async ({ run, choose, press, picture, drag }) => {
    let last = null, count = 0
    const see = async what => {
      const now = await picture()
      writeFileSync(join(out, name, `${game}-${++count}-${what}.png`), now)
      if (last && now.equals(last)) throw Error(`${what}: nothing changed on the screen`)
      last = now
    }
    const go = async (...keys) => { for (const k of keys) { await press(k); await wait(300) } }
    /** It has to go on by itself, close to the time that passes. */
    const sounds = async (what, code) => {
      await wait(1000)
      const from = await run(code), began = Date.now()
      await wait(2000)
      const to = await run(code), passed = (Date.now() - began) / 1000
      if (from < 0 || to < 0 || Math.abs(to - from - passed) > 0.5) throw Error(`${what} isn't heard: ${from}, then ${to} after ${passed} s`)
      console.log(`${what} is heard, ${(to - from).toFixed(2)} s of it in ${passed.toFixed(2)} s`)
    }
    const frames = async what => console.log(`${what}: ${await run(`new Promise(done => {
      const at = [], f = t => { at.push(t); t - at[0] > 2000 ? done(Math.round((at.length - 1) / (t - at[0]) * 1000) + ' frames a second, the longest ' + Math.round(Math.max(...at.slice(1).map((t, i) => t - at[i]))) + ' ms') : requestAnimationFrame(f) }
      requestAnimationFrame(f)
    })`)}`)
    await run(LISTEN)
    await choose()
    await wait(1000)
    await see('globe')
    await drag([550, 400], [700, 420])
    await see('dragged')
    // LBA1 has no islands, so its groups are one less.
    const at = n => String(game === '1' ? n - 1 : n)
    if (game === '2') {
      await go(at(2), 'Enter')
      await wait(700)
      await see('island')
      await go('c', 's')
      await wait(500)
      await see('somebody')
      await frames('an island')
      await go('Escape', 'Escape')
    }
    await go(at(4), 'Enter')
    await wait(500)
    await see('room')
    await go('Escape', at(5), 'Enter')
    await sounds('a film', FILE)
    await see('film')
    await frames('a film')
    await go('Escape', at(7), at(7), at(7), 'Enter')
    await sounds('a piece of music', FLOW)
    await see('music')
    // In Safari's engine it would be the real screen, in front of whoever is working there. And Firefox without a window never has the
    // focus, so it refuses this to any page.
    if (name !== 'chrome') return
    await go('Escape', '1', 'f')
    await wait(700)
    if (!await run('!!document.fullscreenElement')) throw Error('it did not go full screen')
    console.log('goes full screen')
  })
  // withPage ends the process. What was wrong counts all the same.
  process.on('exit', () => { if (wrong) process.exitCode = 1 })
}
