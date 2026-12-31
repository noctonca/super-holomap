// The built web page on a port of this computer, for the browsers that the tests run it in.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { join, extname, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const wait = ms => new Promise(r => setTimeout(r, ms))

/** Gives its address, and `close`. */
export async function served() {
  const page = process.env.PAGE ?? join(dirname(fileURLToPath(import.meta.url)), '../build/page')
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.ttf': 'font/ttf' }
  const server = createServer((q, a) => {
    const path = decodeURIComponent(q.url.split('?')[0])
    const from = join(page, path === '/' ? 'index.html' : path)
    try { const data = readFileSync(from); a.writeHead(200, { 'content-type': TYPES[extname(from)] ?? 'application/octet-stream' }); a.end(data) } catch { a.writeHead(404); a.end() }
  }).listen(0, '127.0.0.1')
  await new Promise(r => server.once('listening', r))
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }
}

/** Waits until the page shows the viewer, and says how long that took. */
export async function opened(run) {
  const began = Date.now()
  while (!(await run(`document.body.className === 'open'`))) {
    if (Date.now() - began > 20000) throw Error(`the page didn't open; it says "${await run(`document.getElementById('said').textContent`)}"`)
    await wait(50)
  }
  console.log(`open ${Date.now() - began} ms after the files were chosen; the page says "${await run(`document.getElementById('said').textContent`)}"`)
}
