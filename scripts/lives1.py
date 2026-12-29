#!/usr/bin/env python3
"""Checks how LBA1's people live together in their rooms against the game's own program.

    lives1.py BLOOD LBA1DIR TOOLS [EVERY]

RELENT.EXE reads each room in an emulator, as people1.py has it. Then everybody there goes along their track and lives for
a minute, by the game's own DoDir, DoTrack, DoAnim, CheckZoneSce and DoLife, which cpp/lives1.c calls as MainLoop does. All
of it has to be what `hqr-blood lives` writes, which also says where Twinsen stands. With EVERY, only every so many rooms.

What the viewer doesn't run is taken out of the lives before: such an order becomes a jump to the next, or the end of the
life if it is a question or a way out of the room. Zones do nothing but for scripts and signs, hits do nothing, and
animations hit, throw and sound nothing. TOOLS and the packages are as for walks1.py.
"""
import os
import struct
import subprocess
import sys
from collections import Counter
from concurrent.futures import ProcessPoolExecutor

sys.dont_write_bytecode = True
import people1
import walks1
from people1 import BLOOD, EVERY, GAME, MORE, OBJECT, PARTS

CODE, LIVES, SIZE = walks1.CODE, 0x05100000, 0x800000
OUT = 12 + 4 * 100 + 12 + 2 * 100 * 22 + 64 * 5000
FIELDS = 22
HEAD = struct.Struct('<10h')
FIELD = 'x y z turn slope order label life look animation flags points met zone carrier pose label-order kept-order body use way trail'.split()

# GERELIFE.C: how many bytes follow the number of each order. `?` is a question, `d` a way to go about, `s` a name.
SIZES = '00?2?-----10???201212232321dd11212302100200030122221111?11111222s10122211111123020000000100300011000100200'
OF = {1, 2, 4, 6, 8, 10, 11, 12, 15, 17, 22, 25}
WORDS = {2, 12, 19, 22, 26}
# What the viewer doesn't run, what it ends a life at, what would be done to somebody else if they are Twinsen, and
# what would be if the life is his.
LEFT = {29, 30, 46, 51, 57, 63, 64, 65, 66, 68, 72, 73, 76, 81, 82, 83, 84, 85, 86, 87, 92, 93, 94, 96, 99, 100, 101, 102, 103, 104}
ENDS = {52, 69, 91, 97, 98, 105}
OTHERS = {18, 20, 24, 28, 37, 61, 62}
OWN = {17, 19, 23, 26, 27, 38, 42, 43, 47, 48, 49, 50, 53, 54, 56, 58, 80, 95}


def left_out(life, his):
    """The life without what isn't run."""
    out, at = bytearray(life), 0
    while at < len(life):
        code, size = life[at], SIZES[life[at]]
        if size == '?': n = 5 + (life[at + 1] in OF) + (life[at + 1] in WORDS)
        elif size == 'd': n = 1 + (life[at + 1 + (code == 28)] == 2) + (code == 28)
        elif size == 's': n = life.index(b'\0', at + 1) - at
        else: n = int(size)
        if code in ENDS: out[at] = 0
        elif code in LEFT or code in OTHERS and life[at + 1] == 0 or code in OWN and his:
            # Nothing, a label, or a jump.
            out[at] = (1, 10, 3)[min(n, 2)]
            if n > 1: out[at + 1:at + 3] = struct.pack('<h', at + 1 + n)
        at += 1 + n
    return bytes(out)


class Game(walks1.Game):
    def __init__(self):
        super().__init__(source='lives1.c')
        e = self.e
        self.live = CODE + self.found['live']
        e.uc.mem_map(LIVES, SIZE)
        # Twinsen is there as well.
        for name in ('LoadFicPerso', self.restarts, 'SetComportement'): e.uc.mem_write(e.addr(name), self.image(e.addr(name), 5))
        for quiet in ['TestRestoreModeSVGA', 'DrawBulle', 'TestCoulDial', 'WaitReleaseSpace', 'BigWinDial', 'NormalWinDial', 'HitObj', 'Speak',
                      'GiveExtraBonus', 0x18100]: e.uc.mem_write(e.addr(quiet), b'\x31\xc0\xc3')
        self.takes('Dial', 'InitIncrustDisp')
        # AffScene is needed by nobody here.
        self.own['AffScene'] = (e.addr('AffScene'), e.mem('AffScene', 3), b'\x31\xc0\xc3')
        at = 0x22A67
        assert e.mem(at, 6) == b'\x8b\x35' + struct.pack('<I', e.addr('PtrPrg'))
        e.uc.mem_write(at, b'\xe8' + struct.pack('<i', CODE + self.found['note'] - at - 5) + b'\x90')

    def image(self, a, n):
        for o in self.e.le.objs:
            if o.base <= a < o.base + len(o.data): return bytes(o.data[a - o.base:a - o.base + n])

    def enter(self, n):
        e = self.e
        # Twinsen goes on from the pose he had in the room before.
        for name in ('BufferAnim', 'PtrBufferAnim'): e.wr(name, LIVES + SIZE - 0x2000, '<I')
        # A story that is further on has another room in the place of number 4.
        e.uc.mem_write(e.addr('ListFlagGame'), bytes(255))
        super().enter(n)
        zones = e.rd(0x4C258, '<I')
        for i in range(e.rd(0x40E04, '<h')):
            if e.rd(zones + 24 * i + 12, '<h') not in (2, 5): e.wr(zones + 24 * i + 12, 99, '<h')
        self.count = e.rd('NbObjets')
        for i in range(self.count):
            a = e.rd('ListObjet', '<I', OBJECT * i + 0x48)
            # Its size is before it in the scene.
            size, = struct.unpack('<H', e.mem(a - 2, 2))
            e.uc.mem_write(a, left_out(e.mem(a, size), i == 0))
        self.keep()

    def lives(self, head):
        _, n, p, count, him, x, y, z, story, most = head
        e = self.e
        if count != self.count: raise SystemExit('scene %d has %d people' % (n, self.count))
        self.back()
        e.uc.mem_write(LIVES, bytes(OUT))
        e.call(self.live, him, x, y, z, story, most, limit=0)
        size = e.rd(LIVES + 8, '<I')
        if OUT + 2 * size > SIZE: raise SystemExit('too much to note')
        return e.mem(LIVES + OUT, 2 * size)


def told(data):
    """What was noted, an event at a time."""
    v, at, out = struct.unpack('<%dh' % (len(data) // 2), data), 0, []
    while at < len(v):
        n = 4 if v[at + 1] >= 1000 else 2 + FIELDS
        out.append(v[at:at + n])
        at += n
    return out


def minutes(blood):
    """What hqr-blood writes, a minute at a time."""
    left = b''
    head = HEAD.unpack(blood.read(HEAD.size))
    data = blood.read()
    at = 0
    while True:
        start = at
        while at < len(data):
            step, kind = struct.unpack_from('<2h', data, at)
            if step == -1: break
            at += 8 if kind >= 1000 else 2 * (2 + FIELDS)
        yield head, data[start:at]
        if at == len(data): return
        head, at = HEAD.unpack_from(data, at), at + HEAD.size


def rooms(part):
    game, now, same, wrong, kinds, seen = Game(), None, 0, [], Counter(), set()
    with open(os.environ['LIVES1'], 'rb') as f:
        for i, (head, want) in enumerate(minutes(f)):
            n = head[1]
            if i % PARTS != part: continue
            if n != now: now = n; game.enter(n)
            seen.add(n)
            got = game.lives(head)
            if got == want:
                same += 1
                continue
            a, b = told(got), told(want)
            i = next((i for i in range(min(len(a), len(b))) if a[i] != b[i]), min(len(a), len(b)))
            x, y = (l[i] if i < len(l) else () for l in (a, b))
            what = 'event'
            if len(x) == len(y) == 2 + FIELDS and x[:2] == y[:2]: what = FIELD[next(k for k in range(FIELDS) if x[2 + k] != y[2 + k])]
            kinds[what] += 1
            wrong.append((n, head[2], what, 'game', x, 'viewer', y))
    return same, wrong, kinds, seen


if __name__ == '__main__':
    import tempfile
    with tempfile.NamedTemporaryFile() as f:
        subprocess.run([BLOOD, 'lives', GAME, str(EVERY)], stdout=f, stderr=subprocess.DEVNULL, check=True)
        os.environ['LIVES1'] = f.name
        with ProcessPoolExecutor(PARTS, initializer=people1.end_with, initargs=(os.getpid(),)) as pool: results = list(pool.map(rooms, range(PARTS)))
    same, wrong = sum(r[0] for r in results), [w for r in results for w in r[1]]
    print('LBA1 lives: %d minutes in %d rooms the same as in the game at every step' % (same, len(set().union(*(r[3] for r in results)))))
    if wrong or not same:
        print('DIFFERENT: %d minutes, by what first %s' % (len(wrong), sum((r[2] for r in results), Counter())))
        for w in sorted(wrong)[:int(os.environ.get('SHOW', 12))]: print(*w)
        sys.exit(1)
