// Opens the web page in a browser without a window, gives it a game's files, presses keys and saves what
// is on screen. Usage: [BROWSER=firefox|chrome|safari] browser_test.mjs OUT_DIR GAME_DIR WIDTHxHEIGHT [--films] [KEY...]
// In place of a key, =500 waits so many ms, @NAME saves a picture, % counts frames for three seconds, !KEY isn't waited for, and
// ~10,20,30,40 drags the mouse from one point to another. Chrome and Safari always go through the whole folder, films and all.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { wait } from './served.mjs'

const [out, game, shape, ...rest] = process.argv.slice(2)
const films = rest[0] === '--films', keys = films ? rest.slice(1) : rest
const { withPage } = await import(`./${process.env.BROWSER ?? 'firefox'}.mjs`)
await withPage({ game, shape, films, limit: 120000 }, async ({ run, choose, press, picture, drag }) => {
  const save = async name => writeFileSync(join(out, `${name}.png`), await picture())
  const count = async () => console.log('frames a second, and the longest in ms:', await run(`new Promise(done => {
    const at = [], f = t => { at.push(t); t - at[0] > 3000 ? done(Math.round((at.length - 1) / (t - at[0]) * 1000) + ', ' + Math.round(Math.max(...at.slice(1).map((t, i) => t - at[i])))) : requestAnimationFrame(f) }
    requestAnimationFrame(f)
  })`))
  await save('page-start')
  await choose()
  await wait(1500)
  await save('page-sheet')
  for (const [i, arg] of keys.entries()) {
    if (arg.length > 1 && arg[0] === '=') { await wait(Number(arg.slice(1))); continue }
    if (arg.length > 1 && arg[0] === '~') { const [a, b, c, d] = arg.slice(1).split(',').map(Number); await drag([a, b], [c, d]); continue }
    if (arg[0] === '@') { await save(arg.slice(1)); continue }
    if (arg === '%') { await count(); continue }
    const quick = arg[0] === '!' && arg.length > 1
    await press(quick ? arg.slice(1) : arg)
    if (!quick) await wait(700)
    if (i === keys.length - 1) await save('page-keys')
  }
  await count()
})
