// Finds the games in the files that the user chose, and reads what the viewer needs of them.

import { voices as onDisc } from './disc.js'

const GAMES = [
  { game: 1, sign: 'LBA_GRI.HQR', files: ['LBA_GRI', 'LBA_BRK', 'LBA_BLL', 'SPRITES', 'BODY', 'ANIM', 'FILE3D', 'RESS', 'SAMPLES', 'TEXT', 'INVOBJ', 'SCENE'].map(n => `${n}.HQR`) },
  { game: 2, sign: 'LBA_BKG.HQR', files: ['LBA_BKG', 'SPRIRAW', 'ANIM3DS', 'SPRITES', 'BODY', 'ANIM', 'RESS', 'SAMPLES', 'TEXT', 'SCREEN', 'OBJFIX', 'SCENE', 'HOLOMAP', 'LBA2'].map(n => `${n}.HQR`) },
]
const LANGUAGES = ['EN', 'FR', 'DE', 'SP', 'IT', 'PO']

/** What can have films in it: the CD's image, LBA2's archive, and LBA1's as files. */
const FILMS = [null, /^([^/]+\.(DOT|GOG|BIN|ISO|IMG)|FLA\/[^/]+)$/, /^([^/]+\.(DOT|GOG|BIN|ISO|IMG)|(VIDEO\/)?VIDEO\.HQR)$/]

/** The image of a CD, which can have the voices that the folder doesn't. */
const IMAGE = /\.(DOT|GOG|BIN|ISO|IMG)$/

/** What can have music in it: the CD's image and its cue sheet, LBA1's notes and their instruments, and LBA2's as files. */
const MUSIC = [null, /^[^/]+\.(DOT|BIN|IMG|CUE|DAT)$|^(MIDI_SB\.HQR|SAMPLE\.OPL)$/, /^([^/]+\.(GOG|DOT|BIN|ISO|IMG|CUE|DAT|OGG)|MUSIC\/[^/]+\.(OGG|WAV))$/]
/** A cue sheet or instruments alone are no music, and other files end in the same way. */
const SHEET = /\.(CUE|DAT|OPL)$/

/**
 * `chosen` is a list of { path, file }. Gives the files to read, as [path for the program, file], and as `films` and `music`
 * those that can have some in them, which are far too large to read whole.
 */
export async function pick(chosen) {
  const dirs = new Map()
  for (const { path, file } of chosen) {
    const at = path.lastIndexOf('/'), dir = path.slice(0, at + 1).toUpperCase(), name = path.slice(at + 1).toUpperCase()
    if (!dirs.has(dir)) dirs.set(dir, new Map())
    dirs.get(dir).set(name, file)
  }
  const out = [], films = [], music = []
  for (const { game, sign, files } of GAMES) {
    // Of several copies of a game, the one with the most of its files, and then with voices.
    let best = null, most = 0
    for (const [dir, has] of dirs) {
      if (!has.has(sign)) continue
      const count = files.filter(f => has.has(f)).length * 2 + (dirs.has(`${dir}VOX/`) ? 1 : 0)
      if (count > most) { best = dir; most = count }
    }
    if (best === null) continue
    const has = dirs.get(best), voices = new Map()
    for (const [name, file] of has) if (files.includes(name) || /\.(ILE|OBL)$/.test(name)) out.push([`/${game}/${name}`, file])
    // The voices of the first language there is, as the program chooses it. Those in the folder go before those on the CD.
    for (const [name, file] of has) if (IMAGE.test(name) && !voices.size) for (const [voice, part] of await onDisc(file)) voices.set(voice, part)
    for (const [name, file] of dirs.get(`${best}VOX/`) ?? []) voices.set(name, file)
    const spoken = [...voices].filter(([name]) => name.endsWith('.VOX'))
    const language = LANGUAGES.find(l => spoken.some(([name]) => name.startsWith(`${l}_`)))
    for (const [name, file] of spoken) if (language && name.startsWith(`${language}_`)) out.push([`/${game}/VOX/${name}`, file])
    const under = subs => subs.flatMap(sub => [...dirs.get(best + sub) ?? []].map(([name, file]) => [sub + name, file]))
    const large = under(['', 'FLA/', 'VIDEO/']).filter(([name]) => FILMS[game].test(name))
    const tunes = under(['', 'MUSIC/']).filter(([name]) => MUSIC[game].test(name))
    if (tunes.some(([name]) => !SHEET.test(name))) music.push(...tunes.map(([name, file]) => [`/${game}/${name}`, file]))
    // LBA2's list of their names is in RESS.HQR.
    if (large.length) films.push(...[...large, ...(has.has('RESS.HQR') ? [['RESS.HQR', has.get('RESS.HQR')]] : [])].map(([name, file]) => [`/${game}/${name}`, file]))
  }
  return Object.assign(out, { films, music })
}

/** Reads them all, saying how far it is, from 0 to 1. */
export async function read(picked, progress) {
  const all = picked.reduce((sum, [, file]) => sum + file.size, 0)
  const out = new Map()
  let done = 0
  for (const [path, file] of picked) {
    out.set(path, new Uint8Array(await file.arrayBuffer()))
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
