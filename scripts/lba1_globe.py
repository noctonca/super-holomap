#!/usr/bin/env python3
"""Checks LBA1's holomap against the game's own program.

    lba1_globe.py BLOOD LBA1DIR TOOLS

Runs the game's whole `HoloMap` in an emulator, presses the keys that `hqr-blood old-globe` says it pressed, at the same
times, and compares every picture that it copies to the screen. TOOLS is as for lba1.py. What has to do with the screen's
hardware, files, texts, sounds and the clock is answered here instead.
"""
import struct
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor

BLOOD, GAME, TOOLS = sys.argv[1:4]
PARTS = 4
W, H = 640, 480
LEFT, TOP, WIDE, HIGH = 170, 50, 301, 281
ESCAPE = 1
SORT, SORT_BYTES = 0x2e4fc, 0x1a9
ARROWS, TIMER, HERO = 0x4ca08, 'TimerRef', 'NumCube'
# Nothing of these can be seen in a picture.
QUIET = '''SaveTimer RestoreTimer FadeToBlack FadeToPal HQ_StopSample Cls Flip CopyScreen DrawTitle InitDial TestCoulDial
           PalMulti OpenDial Init3DGame'''.split()


class Game:
    """The program, with what it asks of the machine answered: `answers` has a function for each name."""

    def __init__(self):
        sys.path.insert(0, TOOLS)
        from hqr import entries
        from l1render import L1Render
        from unicorn import UC_HOOK_INTR
        from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
        self.r = L1Render()
        self.e = self.r.e
        self.ress = dict(entries('%s/RESS.HQR' % GAME))
        self.regs = UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
        self.answers = {name: lambda *_: 0 for name in QUIET}
        self.answers['Load_HQR'] = self.load
        self.answers['NextDialCar'] = lambda *_: 2  # all of the text is there
        self.at = {}
        for name in [*self.answers, 'CopyBlockPhys']:
            a = self.e.names[name]
            self.at[a + 2] = name
            self.e.uc.mem_write(a, b'\xcd\x80\xc3')
        self.e.uc.hook_add(UC_HOOK_INTR, self.answer)
        # The sort sets ES to what DS is, which the emulator has no table for; it is so already.
        code = self.e.mem(SORT, SORT_BYTES)
        for old, new in ((b'\x06\x1e\x07', b'\x90' * 3), (b'\x75\xf7\x07', b'\x75\xf7\x90')): code = code.replace(old, new)
        self.e.uc.mem_write(SORT, code)
        self.screen = self.e.alloc(W * H + 65536)
        self.e.wr(0x4c268, self.screen, '<I')

    def answer(self, uc, _number, _data):
        eax, eip, esp = self.regs
        args = struct.unpack('<4I', uc.mem_read(uc.reg_read(esp) + 4, 16))
        uc.reg_write(eax, self.answers[self.at[uc.reg_read(eip)]](*args) & 0xffffffff)

    def load(self, _file, to, slot, _):
        data = bytes(self.ress[slot])
        self.e.uc.mem_write(to, data)
        return len(data)

    def picture(self, left, top, wide, high):
        all_ = self.e.mem(self.r.fb, W * H)
        return b''.join(all_[y * W + left:y * W + left + wide] for y in range(top, top + high))


def visits(part):
    out = subprocess.run([BLOOD, 'old-globe', str(part), str(PARTS), GAME], stdout=subprocess.PIPE, check=True).stdout
    g = Game()
    e = g.e
    at, same, wrong, visit = 0, 0, [], 0
    while at < len(out):
        hero, count = struct.unpack_from('<2i', out, at)
        marks = [struct.unpack_from('<2i', out, at + 8 + 8 * i) for i in range(count)]
        at += 8 + 8 * count
        frames = []
        while len(frames) < 40:
            frames.append((struct.unpack_from('<3i', out, at), out[at + 12:at + 12 + WIDE * HIGH]))
            at += 12 + WIDE * HIGH
        e.uc.mem_write(ARROWS, bytes(150))
        for place, arrow in marks:
            e.uc.mem_write(ARROWS + place, bytes([129 * arrow]))
        e.uc.mem_write(g.r.fb, bytes(W * H))
        e.wr(HERO, hero, '<h')
        e.wr('Key', 0, '<h')
        shown = []

        def press():
            if len(shown) == len(frames):
                e.wr('Key', ESCAPE, '<h')
                return
            ticks, joy, fire = frames[len(shown)][0]
            e.wr(TIMER, ticks, '<I')
            e.wr('Joy', joy, '<h')
            e.wr('Fire', fire, '<h')

        def copied(*_):
            shown.append(g.picture(LEFT, TOP, WIDE, HIGH))
            press()
            return 0
        g.answers['CopyBlockPhys'] = copied
        e.wr(TIMER, 1000, '<I')
        press()
        e.call('HoloMap', limit=0)
        for i, (_, mine) in enumerate(frames):
            if i < len(shown) and shown[i] == mine:
                same += 1
            else:
                wrong.append((part, visit, i, sum(a != b for a, b in zip(shown[i], mine)) if i < len(shown) else -1))
        visit += 1
    return same, wrong


if __name__ == '__main__':
    with ProcessPoolExecutor(PARTS) as pool:
        results = list(pool.map(visits, range(PARTS)))
    wrong = [w for r in results for w in r[1]]
    print('LBA1 holomap: %d pictures of visits to it the same as the game\'s own' % sum(r[0] for r in results))
    if wrong or sum(r[0] for r in results) != 480:
        print('DIFFERENT: %d pictures, first %s' % (len(wrong), wrong[:12]))
        sys.exit(1)
