// Films the web page for the README: plays the scenes below at a clock of its own, so that every
// picture is on time however long it takes to draw, and has ffmpeg make a GIF of them.
// Usage: film.mjs OUT.gif GAMES_DIR [WIDTH], where GAMES_DIR has both games.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { withPage, wait } from './firefox.mjs'

const [out, game, width = '680'] = process.argv.slice(2)
/** Hundredths of a second between pictures, which is what a GIF counts in, and the page's frames in one. */
const STEP = 8, FRAMES = 5

/**
 * Each scene: keys pressed one after another, then those held down, and for how many pictures. `real` ms are waited before the
 * pictures, for what is read on a thread of its own.
 */
const SCENES = [
  // LBA2's holomap, where the page starts: on to another place, and down to an island's plan.
  { pictures: 10 },
  { press: ['ArrowRight'], pictures: 14 },
  { press: ['Enter'], pictures: 12 },
  // Citadel Island, from the air.
  { press: ['Escape', 'Escape', '2', 'ArrowRight'], pictures: 5 },
  { press: ['Enter'], pictures: 2 },
  { hold: ['ArrowUp', 'ArrowRight'], pictures: 12 },
  { hold: ['ArrowUp'], pictures: 14 },
  // Twinsen's house, and out by a door.
  { press: ['Escape', '4'], pictures: 5 },
  { press: ['Enter'], pictures: 8 },
  { press: ['d'], pictures: 6 },
  { press: ['Enter'], pictures: 9 },
  // Esmer Base, where people walk.
  { press: ['Escape', 'Escape', ...Array(12).fill('ArrowRight'), 'Enter'], pictures: 34 },
  // The ticket office, and what the clerk is told to do and say.
  { press: ['Escape', ...Array(28).fill('ArrowRight'), 'Enter'], pictures: 6 },
  { press: ['s', 's'], pictures: 20 },
  // The films, and one of them in the preview.
  { press: ['Escape', 'Escape', '5'], real: 6000, pictures: 14 },
  // LBA1: its holomap, and somebody on the way, step by step.
  { press: ['Tab', '1'], pictures: 4 },
  { press: ['Enter'], pictures: 6 },
  { press: Array(5).fill('ArrowRight'), pictures: 14 },
  { press: ['Escape', 'Escape', '3', ...Array(13).fill('ArrowRight'), 'Enter', 's'], pictures: 34 },
]

const frames = mkdtempSync(join(tmpdir(), 'film-'))
process.on('exit', () => rmSync(frames, { recursive: true, force: true }))

function clock() {
  let now = 0, next = []
  performance.now = () => now
  window.requestAnimationFrame = f => next.push(f)
  window.film = {
    pass(ms) { now += ms; const due = next; next = []; for (const f of due) f(now) },
    press(key, repeat = false) { dispatchEvent(new KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true })) },
    picture: () => document.getElementById('window').toDataURL('image/png').split(',')[1],
  }
}

await withPage({ game, shape: '1024x710', ratio: 1, limit: 280000, before: clock, films: true }, async ({ run, choose }) => {
  await choose()
  let count = 0
  const picture = async () => {
    const data = await run(`(() => { for (let i = 0; i < ${FRAMES}; i++) film.pass(${STEP * 10 / FRAMES}); return film.picture() })()`)
    writeFileSync(join(frames, `${String(count++).padStart(4, '0')}.png`), Buffer.from(data, 'base64'))
  }
  for (const { press = [], hold = [], real = 0, pictures } of SCENES) {
    for (const key of press) await run(`film.press(${JSON.stringify(key)}); film.pass(1)`)
    // Meanwhile the page asks for one thing after another, but its clock stands nearly still.
    for (let i = 0; i < real; i += 20) { await wait(20); await run('film.pass(0.01)') }
    for (let i = 0; i < pictures; i++) {
      for (const key of hold) await run(`film.press(${JSON.stringify(key)}, ${i > 0})`)
      await picture()
    }
  }
  console.log(`${count} pictures, ${count * STEP / 100} s`)
  const from = ['-v', 'error', '-y', '-framerate', String(100 / STEP), '-i', join(frames, '%04d.png')]
  const scaled = `scale=${width}:-1:flags=lanczos`
  execFileSync('ffmpeg', [...from, '-vf', `${scaled},split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, out], { stdio: 'inherit' })
})
