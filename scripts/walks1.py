#!/usr/bin/env python3
"""Checks how LBA1's people follow their tracks against the game's own program.

    walks1.py BLOOD LBA1DIR TOOLS [EVERY]

RELENT.EXE reads each room in an emulator, as people1.py has it. Then everybody there follows their track for a minute,
from its start and from each label, by the game's own DoDir, DoTrack and DoAnim, which cpp/walks1.c calls as MainLoop
does. All of it has to be what `hqr-blood walks` writes. Whoever walks is alone, and zones do nothing. With EVERY,
only every so many rooms. This needs clang, for that one file; TOOLS and the packages are as for lba1.py.
"""
import os
import struct
import subprocess
import sys
import tempfile
from collections import Counter
from concurrent.futures import ProcessPoolExecutor

sys.dont_write_bytecode = True
import people1
from people1 import BLOOD, EVERY, GAME, MORE, OBJECT, PARTS

HERE = os.path.dirname(os.path.abspath(__file__))
CODE, WORK, OUT = 0x04F00000, 0x05000000, 4 + 4 * 4096
STEPS, FIELDS = 1500, 10
WALK = STEPS * FIELDS * 2
HEAD = struct.Struct('<3I')
FIELD = 'x y z turn slope order look animation state pose'.split()


def compiled(source):
    """The code of `source`, and where in it each function is. It has no fixed-up places, as all it calls is."""
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['clang', '-target', 'i386-unknown-elf', '-march=i486', '-O2', '-w', '-ffreestanding', '-fno-pic', '-fno-builtin',
                        '-fno-asynchronous-unwind-tables', '-c', HERE + '/../cpp/' + source, '-o', d + '/walks1.o'], check=True)
        data = open(d + '/walks1.o', 'rb').read()
    at, = struct.unpack_from('<I', data, 0x20)
    size, count, names = struct.unpack_from('<3H', data, 0x2E)
    parts = [struct.unpack_from('<10I', data, at + size * i) for i in range(count)]
    def name(part, n): return data[part[4] + n:data.index(b'\0', part[4] + n)].decode()
    parts = {name(parts[names], p[0]): p for p in parts}
    if any(p[1] == 9 for p in parts.values()): sys.exit(source + ': something in it has to be linked')
    text, symbols = parts['.text'], parts['.symtab']
    found = {}
    for i in range(symbols[5] // 16):
        n, value, _, info = struct.unpack_from('<3IB', data, symbols[4] + 16 * i)
        if info & 15 == 2: found[name(parts['.strtab'], n)] = value
    return data[text[4]:text[4] + text[5]], found


class Game(people1.Game):
    def __init__(self, source='walks1.c'):
        super().__init__()
        e = self.e
        code, self.found = compiled(source)
        e.uc.mem_map(CODE, 0x10000)
        e.uc.mem_map(WORK, 0x100000)
        e.uc.mem_write(CODE, code)
        self.walk = CODE + self.found['walk']
        # Sounds, and a film; it may say that somebody is in a wall, and goes on.
        e.uc.mem_write(e.addr('Message'), b'\x31\xc0\xc3')
        for quiet in ['HQ_3D_MixSample', 'HQ_MixSample', 0x1C9AC, 'PlayAnimFla']: e.uc.mem_write(e.addr(quiet), b'\x31\xc0\xc3')
        # ChangeCube still takes its files from here, before it.
        self.own = {}
        self.takes('HQR_Get', 'rand')
        self.moves = dict(self.entries('%s/ANIM.HQR' % GAME))

    def takes(self, *names):
        """The functions of those names take the places of the game's."""
        for name in names:
            a = self.e.addr(name)
            self.own[name] = a, self.e.mem(a, 5), b'\xe9' + struct.pack('<i', CODE + self.found[name] - a - 5)

    def enter(self, n):
        for a, old, _ in self.own.values(): self.e.uc.mem_write(a, bytes(old))
        self.room(n)
        for i in self.moves: self.e.wr(WORK + 4 + 4 * i, self.get(1, i), '<I')
        # Where the poses go that an animation starts from.
        buffer = self.allocate(5000)
        for name in ('BufferAnim', 'PtrBufferAnim'): self.e.wr(name, buffer, '<I')
        for a, _, new in self.own.values(): self.e.uc.mem_write(a, new)
        self.keep()

    def keep(self):
        self.scene = [(o.base, bytes(self.e.uc.mem_read(o.base, len(o.data)))) for o in self.e.le.objs[1:]]
        self.memory = bytes(self.e.uc.mem_read(MORE, self.at - MORE))

    def back(self):
        for a, data in [*self.scene, (MORE, self.memory)]: self.e.uc.mem_write(a, data)

    def walks(self, who, start):
        e = self.e
        self.back()
        for i in range(e.rd('NbObjets')):
            if i != who: e.wr('ListObjet', -1, '<h', OBJECT * i + 0x18)
        e.call(self.walk, who, start, limit=0)
        return bytes(e.uc.mem_read(WORK + OUT, WALK))


def rooms(part):
    game, now, seen, same, wrong, kinds = Game(), None, -1, 0, [], Counter()
    with subprocess.Popen([BLOOD, 'walks', GAME], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as blood:
        while head := blood.stdout.read(HEAD.size):
            n, who, start = HEAD.unpack(head)
            want = blood.stdout.read(WALK)
            if n != now:
                now, seen = n, seen + 1
                here = seen % EVERY == 0 and seen // EVERY % PARTS == part
                if here: game.enter(n)
            if not here: continue
            got = game.walks(who, start)
            if got == want:
                same += 1
                continue
            at = next(i for i in range(0, WALK, 2) if got[i:i + 2] != want[i:i + 2]) // 2
            row = at // FIELDS
            kinds[FIELD[at % FIELDS]] += 1
            wrong.append((n, who, start, row, FIELD[at % FIELDS], *(struct.unpack_from('<10h', x, row * FIELDS * 2) for x in (got, want))))
        if blood.wait(): sys.exit('hqr-blood stopped')
    return same, wrong, kinds


if __name__ == '__main__':
    with ProcessPoolExecutor(PARTS, initializer=people1.end_with, initargs=(os.getpid(),)) as pool: results = list(pool.map(rooms, range(PARTS)))
    same, wrong = sum(r[0] for r in results), [w for r in results for w in r[1]]
    print('LBA1 tracks: %d walks of a minute the same as in the game at every step' % same)
    if wrong or not same:
        print('DIFFERENT: %d walks, by what first %s' % (len(wrong), sum((r[2] for r in results), Counter())))
        for w in sorted(wrong)[:30]: print(*w)
        sys.exit(1)
