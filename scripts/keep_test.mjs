// Whether the web page keeps games for the next time, adds one to another, and changes from one copy to another:
// node scripts/keep_test.mjs LBA2 LBA1 OTHER_LBA2, each a folder with a game. OTHER_LBA2 is GOG's classic one,
// which has a second copy in Speedrun.
import { withPage, wait } from './firefox.mjs'
import { opened } from './served.mjs'

const [two, one, other] = process.argv.slice(2)
const HOOK = () => {
  window.drawn = []
  const fill = CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText = function (text, ...more) { window.drawn.push(text); return fill.call(this, text, ...more) }
}
const TITLES = ['Little Big Adventure', 'Little Big Adventure 2']

await withPage({ game: two, shape: '1024x710', ratio: 1, limit: 100000, before: HOOK }, async ({ run, ask, context, choose, press }) => {
  let bad = 0
  const same = (what, is, should) => {
    const [a, b] = [JSON.stringify(is), JSON.stringify(should)]
    if (a === b) console.log(`same: ${what}`); else { bad++; console.log(`DIFFERENT: ${what}: ${a}, not ${b}`) }
  }
  const until = async (what, test) => { for (let i = 0; i < 200; i++) { if (await run(test)) return; await wait(50) } throw Error(`${what}: never`) }
  /** The copies on the list: the folder, whether it is chosen, and whether it is kept. */
  const list = async () => {
    await press('o')
    await until('the list', `document.body.className === ''`)
    return JSON.parse(await run(`JSON.stringify([...document.querySelectorAll('.copy')].map(c => [c.querySelector('label').firstChild.data, c.querySelector('input').checked, c.textContent.includes('kept in')]))`))
  }
  const go = async () => { await run(`document.getElementById('go').click()`); await opened(run) }
  const reload = async () => { await ask('browsingContext.reload', { context, wait: 'complete' }) }
  const games = async () => { await run('window.drawn = []; 0'); await wait(600); await run(`window.dispatchEvent(new Event('resize'))`); await wait(600); return JSON.parse(await run(`JSON.stringify(${JSON.stringify(TITLES)}.filter(t => window.drawn.includes(t)))`)) }

  await choose(two, 'two')
  same('one game opens', await games(), [TITLES[1]])
  await run('window.drawn = []; 0')
  await ask('input.performActions', { context, actions: [{ type: 'key', id: 'k', actions: [...'/zoe'].flatMap(value => [{ type: 'keyDown', value }, { type: 'keyUp', value }]) }] })
  await wait(500)
  same('letters right after / are looked for', await run(`window.drawn.includes('zoe_') && window.drawn.includes('People')`), true)
  await press('Escape')
  // The mouse's arrow is a hand over what takes a click.
  const over = async (x, y) => { await ask('input.performActions', { context, actions: [{ type: 'pointer', id: 'm', actions: [{ type: 'pointerMove', x, y }] }] }); await wait(200); return run(`document.getElementById('window').style.cursor`) }
  same('a hand over a button, and none beside it', [await over(76, 24), await over(300, 300)], ['pointer', ''])
  await run('window.drawn = []; 0')
  await press('x')
  await wait(300)
  same('a key that does nothing says so', await run(`window.drawn.includes('That key does nothing here.')`), true)
  await press('g')
  await wait(400)
  await press('PageDown')
  await wait(300)
  await press('Escape')
  await wait(300)
  same('it is on the list, and not kept', await list(), [['two', true, false]])
  same('the list goes back to what is open', await run(`document.getElementById('go').textContent`), 'Go on')
  await go()
  await list()
  await run(`document.getElementById('keep').click()`)
  await choose(one, 'one')
  same('another game is added to it', await games(), TITLES)
  same('both are kept', await list(), [['one', true, true], ['two', true, true]])
  await reload()
  await opened(run)
  same('the story guide is where it was left', await run(`localStorage.getItem('super-holomap-guide')`), '0 1')
  await run('window.drawn = []; 0')
  await press('g')
  await wait(500)
  same('and shows that step', await run(`window.drawn.some(t => t.startsWith('step 2 of'))`), true)
  await press('Escape')
  await wait(300)
  same('both open by themselves the next time', await games(), TITLES)
  await list()
  await choose(other, 'other')
  same('another copy is opened in place of the one before, which stays', await list(), [['one', true, true], ['two', false, true], ['other/Common', true, true], ['other/Speedrun/Windows', false, false]])
  await run(`[...document.querySelectorAll('.copy')].find(c => c.textContent.startsWith('two')).querySelector('input').click()`)
  same('a change has to be opened', await run(`document.getElementById('go').textContent`), 'Open')
  await go()
  await reload()
  await opened(run)
  same('the copy that was open last opens the next time', (await list()).filter(c => c[1]).map(c => c[0]), ['one', 'two'])
  same('a copy that was never opened is not kept', await run(`document.querySelectorAll('.copy').length`), 3)
  for (let left = 2; left >= 0; left--) {
    await run(`document.querySelector('.copy button').click()`)
    await until('a copy is removed', `document.querySelectorAll('.copy').length === ${left}`)
  }
  await reload()
  await wait(1000)
  same('nothing is left of what was removed', await run(`document.body.className + document.querySelectorAll('.copy').length + document.getElementById('first').hidden`), '0false')
  same('nor in the browser', await run(`new Promise(y => { const r = indexedDB.open('super-holomap'); r.onsuccess = () => { const q = r.result.transaction('files').objectStore('files').count(); q.onsuccess = () => y(q.result) } })`), 0)
  if (bad) throw Error(`${bad} wrong`)
})
