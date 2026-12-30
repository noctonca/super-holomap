"""Makes two folders of files that the viewer takes for LBA1's and LBA2's, with nothing of the games in them: python made_game.py DIR.
Pictures of simple shapes, sounds, a film of colours and a long piece of music. Always the same, byte for byte."""
import struct
import sys
from pathlib import Path

RATE = 22050


def archive(entries):
    """An HQR of these entries, none of them packed."""
    at = 4 * (len(entries) + 1)
    table, body = b'', b''
    for e in entries:
        table += struct.pack('<I', at + len(body))
        body += struct.pack('<IIH', len(e), len(e), 0) + e
    return table + struct.pack('<I', at + len(body)) + body


def palette():
    """16 ramps of 16, from dark to light."""
    out = bytearray()
    for ramp in range(16):
        for step in range(16):
            level = (step + 1) * 15
            out += bytes(level * (2 + (ramp >> bit & 1) * 2) // 4 for bit in range(3))
    return bytes(out)


def shape(n, plain):
    """A disc, a ring or a square in the colours of a ramp. What is outside it can be seen through."""
    w, h = 24 + n % 5 * 9, 24 + n % 7 * 6
    rows = []
    for y in range(h):
        row = []
        for x in range(w):
            far = ((2 * x - w + 1) / w) ** 2 + ((2 * y - h + 1) / h) ** 2
            inside = [far < 1, 0.3 < far < 1, True][n % 3]
            row.append(16 * (n % 16) + 1 + (x + y) * 14 // (w + h) if inside else 0)
        rows.append(row)
    head = bytes([w, h, 0, 0])
    if plain:
        return head + bytes(v for row in rows for v in row)
    out = head
    for row in rows:
        runs, x = [], 0
        while x < w:
            end = x + 1
            while end < w and end - x < 64 and (row[end] == 0) == (row[x] == 0):
                end += 1
            runs.append(bytes([end - x - 1]) if row[x] == 0 else bytes([64 | end - x - 1]) + bytes(row[x:end]))
            x = end
        out += bytes([len(runs)]) + b''.join(runs)
    return out


def tone(seconds, step, channels=1):
    """Notes a quarter of a second long, each of them dying away. No sines, whose last digit may differ between machines."""
    out = bytearray()
    for i in range(int(seconds * RATE)):
        note, within = divmod(i, RATE // 4)
        long = 40 + (note * step) % 7 * 12
        wave = abs(i % long * 4 - long * 2) - long
        v = wave * 9000 // long * (RATE // 4 - within) // (RATE // 4)
        out += struct.pack('<h', v) * channels
    return bytes(out)


def wav(samples, channels=1):
    head = struct.pack('<4sIHHIIHH', b'fmt ', 16, 1, channels, RATE, RATE * channels * 2, channels * 2, 16)
    body = b'WAVE' + head + struct.pack('<4sI', b'data', len(samples)) + samples
    return b'RIFF' + struct.pack('<I', len(body)) + body


def film(frames):
    """An LBA1 film, 80 ms a frame, whose screen has another colour in each."""
    out = b'V1.3\0\0' + struct.pack('<I', frames) + bytes([12, 0]) + struct.pack('<HHHBB', 320, 200, 0, 4, 0)
    for i in range(frames):
        colours = struct.pack('<HH', 256, 0) + bytes([i * 4 % 256, 96, 252 - i * 4 % 256]) * 256
        out += struct.pack('<HI', 1, 4 + len(colours)) + struct.pack('<HH', 1, len(colours)) + colours
    return out


def write(folder, files):
    for name, data in files.items():
        path = folder / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)


to = Path(sys.argv[1])
stub = archive([b'none'])
menu = bytes(((x // 40 + y // 40) % 16) * 16 + (x + y) // 72 for y in range(480) for x in range(640))
# Where the colours and the shades of LBA2's rooms are is in front of them.
indoors = struct.pack('<IIII', 0, 16, 0, 16 + 768) + palette() + bytes(65536)
ress = archive([palette(), b'-', b'-', b'-', menu])
write(to / 'one', {
    'LBA_GRI.HQR': stub, 'RESS.HQR': ress,
    'LBA_BRK.HQR': archive([shape(n * 5 + 2, True)[:4] + shape(n * 5 + 2, False)[4:] for n in range(60)]),
    'SPRITES.HQR': archive([struct.pack('<I', 4) + shape(n, False) for n in range(40)]),
    'SAMPLES.HQR': archive([wav(tone(1 + n % 4, n + 1)) for n in range(12)]),
    'FLA/MADE.FLA': film(60),
})
write(to / 'two', {
    'LBA_BKG.HQR': stub, 'RESS.HQR': archive([palette()] + [b'-'] * 41 + [indoors]),
    'SPRIRAW.HQR': archive([struct.pack('<I', 4) + shape(n, True) for n in range(50)]),
    'SAMPLES.HQR': archive([wav(tone(1, n + 3)) for n in range(5)]),
    'MUSIC/TADPCM1.WAV': wav(tone(20, 3, 2), 2),
    'MUSIC/TADPCM2.WAV': wav(tone(3, 5, 2), 2),
})
