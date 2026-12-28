// Opens the web page in Firefox without a window, gives it a game's files, presses keys and saves what
// is on screen. Usage: browser_test.mjs OUT_DIR GAME_DIR WIDTHxHEIGHT [KEY...]
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { withPage, wait } from './firefox.mjs'

const [out, game, shape, ...keys] = process.argv.slice(2)
await withPage({ game, shape }, async ({ ask, run, context, choose }) => {
  const picture = async name => writeFileSync(join(out, `${name}.png`), Buffer.from((await ask('browsingContext.captureScreenshot', { context })).data, 'base64'))
  await picture('page-start')
  await choose()
  await wait(1500)
  await picture('page-sheet')
  const CODES = { Enter: '\uE007', Escape: '\uE00C', Right: '\uE014', Down: '\uE015', Up: '\uE013', Tab: '\uE004', PageDown: '\uE00F' }
  for (const [i, key] of keys.entries()) {
    const value = CODES[key] ?? key
    await ask('input.performActions', { context, actions: [{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value }, { type: 'keyUp', value }] }] })
    await wait(700)
    if (i === keys.length - 1) await picture('page-keys')
  }
  console.log('frames a second:', await run(`new Promise(done => { let n = 0; const from = performance.now(); const f = () => { n++; performance.now() - from > 2000 ? done(Math.round(n / 2)) : requestAnimationFrame(f) }; f() })`))
})
