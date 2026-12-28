#!/usr/bin/env python3
"""Checks LBA1's models, objects and animations against the game's own program.

    lba1.py BLOOD LBA1DIR TOOLS

Runs the drawing and animation routines of RELENT.EXE in an emulator on what `hqr-blood old-models`,
`old-objects` and `moves` say they drew, and compares every pixel and every joint. Also where
`scenes` puts everybody in the rooms. TOOLS holds `emu.py` and
`l1render.py`, which load the program and know its routines by name; they are not part of this
repository. Needs the Python packages unicorn and capstone.
"""
import re
import struct
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor

BLOOD, GAME, TOOLS = sys.argv[1:4]
PARTS = 8
W, H, CX, CY = 640, 480, 320, 240
GROUP = 38


def program():
    sys.path.insert(0, TOOLS)
    from capstone import CS_ARCH_X86, CS_MODE_32, Cs
    from hqr import entries
    from l1render import L1Render
    r = L1Render()
    # The rows' ends have no names: FillVertic_A takes their addresses, the light's second.
    start = r.e.names['FillVertic_A']
    rows, lights = [int(re.search(r'0x\w+', i.op_str).group(), 16)
                    for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(r.e.mem(start, 56), start) if i.mnemonic == 'lea']
    return r.e, r, rows, lights, lambda name: dict(entries('%s/%s.HQR' % (GAME, name)))


def groups_at(body):
    points_at = 16 + struct.unpack_from('<H', body, 14)[0]
    return points_at + 2 + 6 * struct.unpack_from('<H', body, points_at)[0]


def models(job):
    kind, part = job
    e, r, rows, lights, archive = program()
    bodies, anims = archive({'models': 'BODY', 'objects': 'INVOBJ'}[kind]), archive('ANIM')
    out = subprocess.run([BLOOD, 'old-' + kind, str(part), str(PARTS), GAME], stdout=subprocess.PIPE, check=True).stdout
    at, same, pixels, off, wrong = 0, 0, 0, 0, []
    while at < len(out):
        slot, view, zoom, distance, tilt, turn, anim, frame, hx, hy, w, h = struct.unpack_from('<12i', out, at)
        mine = out[at + 48:at + 48 + w * h]
        at += 48 + w * h
        if w and (CX + hx < 0 or CY + hy < 0 or CX + hx + w > W or CY + hy + h > H):
            off += 1
            continue
        body = bytes(bodies[slot])
        low, high = struct.unpack_from('<2h', body, 6)
        middle = (low + high) >> 1
        e.heap = r.base_heap
        e.uc.mem_write(r.fb, bytes(W * H))
        # Rows nothing has set yet are empty, as in a new `Rows`.
        e.uc.mem_write(rows, struct.pack('<h', 1) * H + bytes(2 * H))
        e.uc.mem_write(lights, bytes(4 * H))
        p = e.alloc(body + bytes(64))
        if zoom:
            e.call('SetProjection', CX, CY, 0, zoom, zoom)
            e.call('SetFollowCamera', 0, middle, 0, tilt >> 2, 0, 0, distance)
        else:
            e.call('SetIsoProjection', CX, CY, 512)
            e.call('SetPosCamera', 0, 0, 0)
            e.call('SetAngleCamera', 0, 0, 0)
        e.call('SetLightVector', 896, 950, 0)
        e.call('PatchObjet', p)
        if anim >= 0:
            e.call('SetAnimObjet', frame, e.alloc(bytes(anims[anim]) + bytes(64)), p)
        e.call('AffObjetIso', 0, 0 if zoom else -middle, 0, 0, turn >> 2, 0, p, limit=50_000_000)
        want = bytearray(W * H)
        for y in range(h):
            to = (CY + hy + y) * W + CX + hx
            want[to:to + w] = mine[y * w:(y + 1) * w]
        got = e.mem(r.fb, W * H)
        if got == bytes(want):
            same += 1
            pixels += len(got) - got.count(0)
        else:
            wrong.append((slot, view, sum(a != b for a, b in zip(got, want))))
    return same, pixels, off, wrong


def moves(_):
    e, r, _, _, archive = program()
    anims = archive('ANIM')
    # A body with room for every animation's groups.
    count = 30
    # The 10 bytes after the header are where the game keeps the animation's last frame and time.
    body = struct.pack('<H12xH10xH6xH', 2, 10, 1, count) + bytes(count * GROUP)
    first = groups_at(body) + 2
    out = subprocess.run([BLOOD, 'moves', GAME], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True).stdout
    at, same, wrong, playing = 0, 0, [], None
    while at < len(out):
        slot, ms, n = struct.unpack_from('<3I', out, at)
        mine = [struct.unpack_from('<4h', out, at + 12 + 8 * i) for i in range(n)]
        at += 12 + 8 * n
        if slot != playing:
            playing, e.heap = slot, r.base_heap
            data = bytes(anims[slot])
            frames, _, back = struct.unpack_from('<3H', data)
            a, p = e.alloc(data + bytes(64)), e.alloc(body)
            e.wr('TimerRef', 1000, '<I')
            e.call('SetAnimObjet', 0, a, p)
            # The one that goes back past its end reads what follows it in memory.
            back = min(back, frames - 1)
            to = 1 if frames > 1 else 0
        e.wr('TimerRef', 1000 + ms // 20, '<I')
        if e.call('SetInterAnimObjet', to, a, p) == 1:
            to = back if to + 1 == frames else to + 1
        got = [struct.unpack('<4h', e.mem(p + first + GROUP * (i + 1) + 8, 8)) for i in range(n)]
        if got == mine:
            same += 1
        else:
            wrong.append((slot, ms, [x for x in zip(got, mine) if x[0] != x[1]][:2]))
    return same, 0, 0, wrong


def places(_):
    e, _, _, _, _ = program()
    # As GAMEMENU.C has it for a room.
    e.call('SetIsoProjection', 311, 240, 512)
    e.call('SetPosCamera', 0, 0, 0)
    e.call('Map2Screen', 0, 0, 0)
    # What it writes to has no name either: across first, then down.
    from capstone import CS_ARCH_X86, CS_MODE_32, Cs
    start = e.names['Map2Screen']
    left, top = [e.rd(int(re.search(r'0x\w+', i.op_str).group(), 16))
                 for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(e.mem(start, 67), start) if i.op_str.startswith('dword ptr [0x')]
    text = subprocess.run([BLOOD, 'scenes', GAME], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True).stdout.decode()
    same, wrong, spots = 0, [], {}
    for line in text.splitlines():
        words = line.split()
        if words[0] == 'object' and words[words.index('file') + 1] != '-1':
            at = words.index('at')
            spots[words[1]] = [int(w) for w in words[at + 1:at + 4]]
        elif words[0] == 'scene':
            spots = {}
        elif words[0] == 'start' and 'on' in words and words[1] in spots:
            at = words.index('on')
            e.call('ProjettePoint', *spots[words[1]])
            got = e.rd('Xp', '<h') - left, e.rd('Yp', '<h') - top
            if got == (int(words[at + 1]), int(words[at + 2])):
                same += 1
            else:
                wrong.append((spots[words[1]], got, words[at + 1:at + 3]))
    return same, wrong


if __name__ == '__main__':
    with ProcessPoolExecutor(PARTS) as pool:
        posing, placing = pool.submit(moves, 0), pool.submit(places, 0)
        jobs = [(kind, part) for kind in ('models', 'objects') for part in range(PARTS)]
        results = list(zip(jobs, pool.map(models, jobs)))
    wrong = [w for _, d in results for w in d[3]]
    for kind in ('models', 'objects'):
        drawn = [d for (k, _), d in results if k == kind]
        print('LBA1 %s: %d views, %d pixels the same as the game\'s; %d left out, too large for its screen' %
              (kind, *(sum(d[i] for d in drawn) for i in range(3))))
    same, _, _, off_pose = posing.result()
    print('LBA1 moves: %d poses the same as the game\'s' % same)
    same, off_place = placing.result()
    print('LBA1 scenes: %d people and things where the game puts them' % same)
    if off_place or not same:
        print('DIFFERENT: %d places, first %s' % (len(off_place), off_place[:4]))
        sys.exit(1)
    if wrong or off_pose:
        print('DIFFERENT: %d views, first %s\n%d poses, first %s' % (len(wrong), wrong[:12], len(off_pose), off_pose[:4]))
        sys.exit(1)
