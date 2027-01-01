#!/usr/bin/env python3
"""Checks the music in LBA1's films: lba1flute.py MUSIC LBA1DIR EVENTS WAVS NAME...

EVENTS/NAME.events, which the game's own film player wrote in `hqr-c-player1`, says when a film starts a piece and lets it fade.
WAVS has each film's sound alone and, if Blood found music in it, with that. What the one has more than the other has to be that piece
as `MUSIC samples` gives it, which verify.sh compares with the game's driver and another chip, from then on and as loud.
"""
import re
import struct
import subprocess
import sys
from array import array
from pathlib import Path

music, game, events, wavs, *names = sys.argv[1:]
pieces, with_music = {}, []
for name in names:
    asked = [line.split() for line in Path(events, f'{name}.events').read_text().splitlines() if re.match('music|fade', line)]
    path = Path(wavs, f'{name}.flute.wav')
    if path.exists() != bool(asked): sys.exit(f'{name}: the game asks for {asked or "no music"}, and Blood {"has" if path.exists() else "has no"} music')
    if not asked: continue
    with_music.append(name)
    alone, both = (array('h', Path(wavs, f'{name}{end}.wav').read_bytes()[44:]) for end in ('', '.flute'))
    rate = struct.unpack_from('<I', path.read_bytes(), 24)[0]
    assert len(alone) == len(both)
    turns = []
    for what, us, n in asked:
        at = int(us) * rate // 1_000_000
        if what == 'music': turns.append([at, len(both) // 2, int(n), None])
        else: turns[-1][3] = (at, int(n))
    for i in range(len(turns) - 1): turns[i][1] = turns[i + 1][0]
    want = list(alone)
    for start, end, n, fade in turns:
        if n not in pieces:
            raw = subprocess.run([music, 'samples', '1', game, str(n)], capture_output=True, check=True).stdout
            pieces[n] = (struct.unpack_from('<4I', raw)[1], array('h', raw[16:]))
        chip, piece = pieces[n]
        for at in range(start, end):
            a, b = (at - start) * chip // rate, (at - start + 1) * chip // rate
            part = 1000 if not fade or at < fade[0] else 1000 - min((at - fade[0]) * 1000 // (rate * fade[1]), 1000)
            for side in (0, 1):
                total = sum(piece[a * 2 + side:b * 2 + side:2]) * part
                mean = abs(total) // ((b - a) * 1000) * (1 if total >= 0 else -1)
                want[at * 2 + side] = max(-32768, min(32767, alone[at * 2 + side] + mean))
    wrong = next((i for i in range(len(want)) if want[i] != both[i]), None)
    if wrong is not None: sys.exit(f'{name}: at moment {wrong // 2} there is {both[wrong]}, not {want[wrong]}')
    if max(abs(a - b) for a, b in zip(alone, both)) < 1000: sys.exit(f'{name}: its music is hardly there')
if not with_music: sys.exit('no film asks for music')
print(f"same: the music in {len(with_music)} LBA1 films, {' and '.join(with_music)}, from when the game's own film player starts it, and the other {len(names) - len(with_music)} ask for none")
