// Opens the web page in Firefox without a window, gives it a game's files, presses keys and saves what
// is on screen. Usage: browser_test.mjs OUT_DIR GAME_DIR WIDTHxHEIGHT [--films] [KEY...]
// In place of a key, =500 waits so many ms, @NAME saves a picture, % counts frames for three seconds, and !KEY isn't waited for.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { withPage, wait } from './firefox.mjs'

const [out, game, shape, ...rest] = process.argv.slice(2)
const films = rest[0] === '--films', keys = films ? rest.slice(1) : rest
await withPage({ game, shape, films, limit: 120000 }, async ({ ask, run, context, choose }) => {
  const picture = async name => writeFileSync(join(out, `${name}.png`), Buffer.from((await ask('browsingContext.captureScreenshot', { context })).data, 'base64'))
  const count = async () => console.log('frames a second, and the longest in ms:', await run(`new Promise(done => {
    const at = [], f = t => { at.push(t); t - at[0] > 3000 ? done(Math.round((at.length - 1) / (t - at[0]) * 1000) + ', ' + Math.round(Math.max(...at.slice(1).map((t, i) => t - at[i])))) : requestAnimationFrame(f) }
    requestAnimationFrame(f)
  })`))
  await picture('page-start')
  await choose()
  await wait(1500)
  await picture('page-sheet')
  const CODES = { Enter: '\uE007', Escape: '\uE00C', Right: '\uE014', Left: '\uE012', Down: '\uE015', Home: '\uE011', Space: ' ', Up: '\uE013', Tab: '\uE004', PageDown: '\uE00F' }
  for (const [i, arg] of keys.entries()) {
    const quick = arg[0] === '!' && arg.length > 1, key = quick ? arg.slice(1) : arg
    if (key[0] === '=' && key.length > 1) { await wait(Number(key.slice(1))); continue }
    if (key[0] === '@') { await picture(key.slice(1)); continue }
    if (key === '%') { await count(); continue }
    const value = CODES[key] ?? key
    await ask('input.performActions', { context, actions: [{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value }, { type: 'keyUp', value }] }] })
    if (!quick) await wait(700)
    if (i === keys.length - 1) await picture('page-keys')
  }
  await count()
})
