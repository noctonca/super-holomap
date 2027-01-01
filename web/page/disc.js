// Finds the files on a CD's image, as `disc.blood` does for the desktop: only the folders are read, and then the files asked for.

const SECTOR = 2048, VOLUME = 16
/** The two ways a sector is stored: its whole size, and where the 2048 bytes start in it. */
const LAYOUTS = [[2352, 16], [2048, 0]]
/** An entry of a folder up to its name, and the most bytes of folders that are read: one could hold itself. */
const ENTRY = 33, FOLDERS_MAX = 4 << 20

/** `size` bytes from the start of `sector` on. */
async function bytes(file, [whole, skip], sector, size) {
  const count = Math.ceil(size / SECTOR), from = sector * whole
  if (from + count * whole > file.size) throw Error('The disc image ends too early.')
  const raw = new Uint8Array(await file.slice(from, from + count * whole).arrayBuffer())
  if (whole === SECTOR) return raw.subarray(0, size)
  const out = new Uint8Array(size)
  for (let i = 0; i < count; i++) out.set(raw.subarray(i * whole + skip, i * whole + skip + Math.min(SECTOR, size - i * SECTOR)), i * SECTOR)
  return out
}

const number = (data, at) => new DataView(data.buffer, data.byteOffset).getUint32(at, true)

/** The voices in the folders `VOX` of the image, as [name, file]. */
export const voices = async image => (await files(image)).filter(([folder, name]) => folder === 'VOX' && name.endsWith('.VOX')).map(([, name, file]) => [name, file])

/** All files of the image, as [folder, name, file], where a file has what `read` in files.js needs of one. Empty if it is no image. */
export async function files(image) {
  const out = []
  try {
    for (const layout of LAYOUTS) {
      const volume = await bytes(image, layout, VOLUME, SECTOR).catch(() => null)
      if (!volume || String.fromCharCode(...volume.subarray(1, 6)) !== 'CD001') continue
      const folders = [['', number(volume, 158), number(volume, 166)]]
      let total = 0
      for (const [folder, sector, size] of folders) {
        total += Math.max(size, SECTOR)
        if (total > FOLDERS_MAX) break
        const data = await bytes(image, layout, sector, size)
        for (let at = 0; at < size;) {
          const len = data[at]
          // An entry never lies across two sectors: the rest of this one is empty.
          if (!len) { at = (Math.floor(at / SECTOR) + 1) * SECTOR; continue }
          const chars = data[at + 32]
          if (len < ENTRY + chars || at + len > size) break
          const name = String.fromCharCode(...data.subarray(at + ENTRY, at + ENTRY + chars)).split(';')[0]
          const start = number(data, at + 2), length = number(data, at + 10)
          // A folder's first two entries, with a name of one byte, are itself and the one it is in.
          if (chars > 1 && data[at + 25] & 2) folders.push([name, start, length])
          else if (chars > 1) out.push([folder, name, { size: length, arrayBuffer: async () => (await bytes(image, layout, start, length)).slice().buffer }])
          at += len
        }
      }
      break
    }
  } catch (x) { console.error(x) }
  return out
}
