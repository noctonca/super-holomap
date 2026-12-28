// Films the web page for the README: plays the scenes below at a clock of its own, so that every
// picture is on time however long it takes to draw, and has ffmpeg make a GIF of them.
// Usage: film.mjs OUT.gif GAMES_DIR [WIDTH], where GAMES_DIR has both games.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { withPage } from './firefox.mjs'

const [out, game, width = '680'] = process.argv.slice(2)
/** Hundredths of a second between pictures, which is what a GIF counts in, and the page's frames in one. */
const STEP = 8, FRAMES = 5

/** Each scene: keys pressed one after another, then those held down, and for how many pictures. */
const SCENES = [
  // Citadel Island, from the air. The page starts at LBA2's holomap.
  { press: ['Escape', '2'], pictures: 5 },
  { press: ['ArrowRight'], pictures: 16 },
  { press: ['Enter'], pictures: 3 },
  { hold: ['ArrowUp'], pictures: 10 },
  { hold: ['ArrowUp', 'ArrowRight'], pictures: 12 },
  { hold: ['ArrowUp'], pictures: 17 },
  // LBA2's Twinsen, turning in the preview and then walking.
  { press: ['Escape', '3'], pictures: 4 },
  { press: ['ArrowRight'], pictures: 20 },
  { press: ['Enter', 'PageDown', 'r'], pictures: 18 },
  // His house, built up in the preview, and cut open.
  { press: ['Escape', '4'], pictures: 38 },
  { press: ['Enter'], pictures: 5 },
  { press: ['+'], pictures: 6 },
  ...Array(4).fill({ press: [']'], pictures: 3 }),
  ...Array(5).fill({ press: ['PageDown'], pictures: 2 }),
  // LBA1: a voice found by its words, and an elephant.
  { press: ['Escape', 'Tab', '4', '4'], pictures: 7 },
  { press: ['/'], pictures: 3 },
  ...[...'funfrock'].map(key => ({ press: [key], pictures: 1 })),
  { pictures: 6 },
  { press: ['Enter'], pictures: 7 },
  { press: ['Escape', '1'], pictures: 5 },
  ...Array(6).fill({ press: ['ArrowRight'], pictures: 1 }),
  { press: ['ArrowDown'], pictures: 24 },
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

await withPage({ game, shape: '1024x710', ratio: 1, limit: 280000, before: clock }, async ({ run, choose }) => {
  await choose()
  let count = 0
  const picture = async () => {
    const data = await run(`(() => { for (let i = 0; i < ${FRAMES}; i++) film.pass(${STEP * 10 / FRAMES}); return film.picture() })()`)
    writeFileSync(join(frames, `${String(count++).padStart(4, '0')}.png`), Buffer.from(data, 'base64'))
  }
  for (const { press = [], hold = [], pictures } of SCENES) {
    for (const key of press) await run(`film.press(${JSON.stringify(key)}); film.pass(1)`)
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
