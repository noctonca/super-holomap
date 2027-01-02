// Finds the games in the files that the user chose, and reads what the viewer needs of them.

import { voices as onDisc, files as allOn } from './disc.js'

const GAMES = [
  { game: 1, sign: 'LBA_GRI.HQR', files: ['LBA_GRI', 'LBA_BRK', 'LBA_BLL', 'SPRITES', 'BODY', 'ANIM', 'FILE3D', 'RESS', 'SAMPLES', 'TEXT', 'INVOBJ', 'SCENE'].map(n => `${n}.HQR`) },
  { game: 2, sign: 'LBA_BKG.HQR', files: ['LBA_BKG', 'SPRIRAW', 'ANIM3DS', 'SPRITES', 'BODY', 'ANIM', 'RESS', 'SAMPLES', 'TEXT', 'SCREEN', 'OBJFIX', 'SCENE', 'HOLOMAP', 'LBA2'].map(n => `${n}.HQR`) },
]
const LANGUAGES = ['EN', 'FR', 'DE', 'SP', 'IT', 'PO']

/** What can have films in it: the CD's image, LBA2's archive, and LBA1's as files. */
const FILMS = [null, /^([^/]+\.(DOT|GOG|BIN|ISO|IMG)|[^/]+\.FLA|FLASAMP\.HQR|FLA\/[^/]+)$/, /^([^/]+\.(DOT|GOG|BIN|ISO|IMG)|(VIDEO\/)?VIDEO\.HQR)$/]

/** The image of a CD, which can have the voices that the folder doesn't. */
const IMAGE = /\.(DOT|GOG|BIN|ISO|IMG)$/

/** What can have music in it: the CD's image and its cue sheet, LBA1's notes and their instruments, and LBA2's as files. */
const MUSIC = [null, /^[^/]+\.(DOT|BIN|IMG|CUE|DAT)$|^(MIDI_SB\.HQR|SAMPLE\.OPL)$/, /^([^/]+\.(GOG|DOT|BIN|ISO|IMG|CUE|DAT|OGG)|MUSIC\/[^/]+\.(OGG|WAV))$/]
/** A cue sheet or instruments alone are no music, and other files end in the same way. */
const SHEET = /\.(CUE|DAT|OPL)$/
/** LBA1's notes and their instruments, which are there without its CD. */
const NOTES = /^(MIDI_SB\.HQR|SAMPLE\.OPL)$/
const isTrack = ([name]) => !SHEET.test(name) && !NOTES.test(name)

/** The best copy of each game in `chosen`: the files to read, and as `films` and `music` those that are far too large to read whole. */
export async function pick(chosen) {
  const out = Object.assign([], { films: [], music: [] }), games = new Set()
  for (const copy of await copies(chosen, true)) {
    if (games.has(copy.game)) continue
    games.add(copy.game)
    out.push(...copy.files)
    out.films.push(...copy.films)
    out.music.push(...copy.music)
  }
  return out
}

/**
 * `chosen` is a list of { path, file }. Gives every copy of a game in it, or with `best` only the best of each: `game`, its folder as
 * `label`, an `id` that it has again the next time, and `files`, `films` and `music`, each as [path for the program, file].
 */
export async function copies(chosen, best = false) {
  const dirs = new Map(), named = new Map()
  for (const { path, file } of chosen) {
    const at = path.lastIndexOf('/'), dir = path.slice(0, at + 1).toUpperCase(), name = path.slice(at + 1).toUpperCase()
    if (!dirs.has(dir)) dirs.set(dir, new Map())
    dirs.get(dir).set(name, file)
    named.set(dir, path.slice(0, Math.max(at, 0)).replace(/^\//, ''))
  }
  const out = []
  for (const { game, sign, files } of GAMES) {
    // Of several copies of a game, the one with the most of its files, and then with voices.
    const worth = dir => files.filter(f => dirs.get(dir).has(f)).length * 2 + (dirs.has(`${dir}VOX/`) ? 1 : 0)
    const all = [...dirs.keys()].filter(dir => dirs.get(dir).has(sign)).sort((a, b) => worth(b) - worth(a))
    for (const dir of best ? all.slice(0, 1) : all) {
      const copy = await whole(dirs, dir, all.filter(d => d !== dir), { game, sign, files })
      const size = copy.files.reduce((sum, [, file]) => sum + file.size, 0)
      out.push({ game, label: named.get(dir) || 'your files', id: `${game}|${named.get(dir)}|${copy.files.length}|${size}`, ...copy })
    }
  }
  return out
}

/** All that there is of the copy in `dir`. */
async function whole(dirs, dir, others, { game, sign, files }) {
  const out = [], films = [], music = []
  const has = dirs.get(dir)
  for (const [name, file] of has) if (files.includes(name) || /\.(ILE|OBL)$/.test(name)) out.push([`/${game}/${name}`, file])
  let { spoken, large, tunes } = await extras(dirs, dir, game)
  // What it lacks of these can be in another copy, as when a game is installed and its CD's image is in a folder beside it.
  if (!spoken.length || !large.length || !tunes.some(isTrack)) {
    for (const dir of [...others, ...await withImage(dirs, sign)]) {
      const more = await extras(dirs, dir, game)
      if (!spoken.length) spoken = more.spoken
      if (!large.length) large = more.large
      if (!tunes.some(isTrack) && more.tunes.some(isTrack)) tunes = [...more.tunes, ...tunes.filter(([name]) => NOTES.test(name) && !more.tunes.some(([n]) => n === name))]
    }
  }
  for (const [name, file] of spoken) out.push([`/${game}/VOX/${name}`, file])
  if (tunes.some(([name]) => !SHEET.test(name))) music.push(...tunes.map(([name, file]) => [`/${game}/${name}`, file]))
  // LBA2's list of their names is in RESS.HQR.
  // Some of LBA1's films ask for a piece of the game's music.
  const flute = game === 1 ? tunes.filter(([name]) => NOTES.test(name)) : []
  if (large.length) films.push(...[...large, ...flute, ...(has.has('RESS.HQR') ? [['RESS.HQR', has.get('RESS.HQR')]] : [])].map(([name, file]) => [`/${game}/${name}`, file]))
  return { files: out, films, music }
}

/** The voices of a copy, and what can have films and music in it, as [name, file]. */
async function extras(dirs, dir, game) {
  const voices = new Map()
  // The voices of the first language there is, as the program chooses it. Those in the folder go before those on the CD.
  for (const [name, file] of dirs.get(dir)) if (IMAGE.test(name) && !voices.size) for (const [voice, part] of await onDisc(file)) voices.set(voice, part)
  for (const [name, file] of dirs.get(`${dir}VOX/`) ?? []) voices.set(name, file)
  const all = [...voices].filter(([name]) => name.endsWith('.VOX'))
  const language = LANGUAGES.find(l => all.some(([name]) => name.startsWith(`${l}_`)))
  const under = subs => subs.flatMap(sub => [...dirs.get(dir + sub) ?? []].map(([name, file]) => [sub + name, file]))
  return {
    spoken: all.filter(([name]) => language && name.startsWith(`${language}_`)),
    large: under(['', 'FLA/', 'VIDEO/']).filter(([name]) => FILMS[game].test(name)),
    tunes: under(['', 'MUSIC/']).filter(([name]) => MUSIC[game].test(name)),
  }
}

/** The folders without a game that have the image of a CD with this one. */
async function withImage(dirs, sign) {
  const out = []
  for (const [dir, has] of dirs) {
    if (GAMES.some(g => has.has(g.sign))) continue
    for (const [name, file] of has) if (IMAGE.test(name) && (await allOn(file)).some(([, n]) => n === sign)) { out.push(dir); break }
  }
  return out
}

/** Reads them all, saying how far it is, from 0 to 1. */
export async function read(picked, progress) {
  const all = picked.reduce((sum, [, file]) => sum + file.size, 0)
  const out = new Map()
  let done = 0
  for (const [path, file] of picked) {
    // One that can't be read is as if it were empty: its name is said, and the rest opens.
    out.set(path, await file.arrayBuffer().then(all => new Uint8Array(all), () => new Uint8Array()))
    done += file.size
    progress(done / all)
  }
  return out
}

/** The files under what was dropped, as `pick` takes them. */
export async function dropped(items) {
  const out = []
  const walk = async (entry, deep) => {
    if (entry.isFile) {
      out.push({ path: entry.fullPath, file: await new Promise((yes, no) => entry.file(yes, no)) })
    } else if (deep < 6) {
      const reader = entry.createReader()
      for (;;) {
        const some = await new Promise((yes, no) => reader.readEntries(yes, no))
        if (!some.length) break
        for (const next of some) await walk(next, deep + 1)
      }
    }
  }
  for (const entry of items.map(i => i.webkitGetAsEntry()).filter(Boolean)) await walk(entry, 0)
  return out
}
