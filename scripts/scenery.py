#!/usr/bin/env python3
"""Sheets of the models that stand on LBA2's islands: scenery.py HQR-BLOOD LBA2DIR OUTDIR [ISLAND:NUMBER,...]. They hold the game's pictures, so they stay out of
the repository. A model that looks the same on several islands is there once. Needs Pillow."""
import hashlib
import struct
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

# Two sides of it, and it in its place.
SIDE, TURNS, ACROSS, DOWN, TEXT = 128, 3, 4, 7, 24


def read(blood, game):
    """(island, number, count, hidden, (wide, high, deep), steps, pictures, palette) for each."""
    raw = subprocess.run([blood, 'scenery', game], capture_output=True, check=True).stdout
    at = 0
    while at < len(raw):
        name, count = raw[at:at + 8].decode().strip(), struct.unpack_from('<I', raw, at + 8)[0]
        palette = raw[at + 12:at + 780]
        at += 780
        for _ in range(count):
            n = struct.unpack_from('<7I', raw, at)
            pictures = [raw[at + 28 + SIDE * SIDE * k:at + 28 + SIDE * SIDE * (k + 1)] for k in range(TURNS)]
            at += 28 + SIDE * SIDE * TURNS
            yield name, n[0], n[1], n[2], n[3:6], n[6], pictures, palette


if __name__ == '__main__':
    out = Path(sys.argv[3])
    out.mkdir(parents=True, exist_ok=True)
    only = set(sys.argv[4].split(',')) if len(sys.argv) > 4 else None
    once = {}
    for m in read(*sys.argv[1:3]):
        if only is None or f'{m[0]}:{m[1]}' in only: once.setdefault(hashlib.md5(b''.join(m[6][:2]) + m[7] + bytes(str(m[4]), 'ascii')).digest(), []).append(m)
    groups = list(once.values())
    for page in range(0, len(groups), ACROSS * DOWN):
        sheet = Image.new('RGB', (ACROSS * (SIDE * TURNS + 4), DOWN * (SIDE + TEXT)), 'black')
        draw = ImageDraw.Draw(sheet)
        for i, same in enumerate(groups[page:page + ACROSS * DOWN]):
            x, y = i % ACROSS * (SIDE * TURNS + 4), i // ACROSS * (SIDE + TEXT)
            name, number, count, hidden, size, _, pictures, palette = same[0]
            for k, p in enumerate(pictures):
                one = Image.frombytes('P', (SIDE, SIDE), p)
                one.putpalette(palette)
                sheet.paste(one.convert('RGB'), (x + k * SIDE, y + TEXT))
            draw.text((x + 2, y), f'{name} {number}' + ''.join(f', {m[0]} {m[1]}' for m in same[1:])[:24], 'yellow')
            draw.text((x + 2, y + 11), f'{sum(m[2] for m in same)}x{f" {hidden} hidden" if hidden else ""}  {size[0]}/{size[1]}/{size[2]}', 'white')
        sheet.save(out / f'{page // (ACROSS * DOWN):02}.png')
    print(f'{sum(map(len, groups))} models, {len(groups)} that differ, {page // (ACROSS * DOWN) + 1} sheets')
