#!/usr/bin/env python3
"""Checks LBA1's rooms with their people and things against the game's own program.

    people1.py BLOOD LBA1DIR TOOLS [EVERY]

Runs RELENT.EXE's own ChangeCube (which reads the scene, the room, its bricks and everybody in it) and
AffScene (which draws them, sorts them, and puts bricks before them) in an emulator, with the screen on
each person or thing in turn until all have been seen, and compares the screens with `hqr-blood people`.
What asks for DOS, sound, music, colours or saved games is answered here. The hero is left out, and
shadows are off, as the game's own option has it. With EVERY, only every so many rooms. TOOLS and the
Python packages are as for lba1.py.
"""
import os
import re
import struct
import subprocess
import sys
import threading
import time
from concurrent.futures import ProcessPoolExecutor

BLOOD, GAME, TOOLS = sys.argv[1:4]
EVERY = int(sys.argv[4]) if len(sys.argv) > 4 else 1
PARTS = 4
W, H = 640, 480
# AffScene passes over who stands further outside the screen than this, and a body reaches in from there.
LEFT, TOP, RIGHT, BOTTOM = 96, 128, 640 - 64, 440
OBJECT = 0x7C
# These have no names in TOOLS: they are what the named routines' instructions work on, in the order of the C.
NUM_CUBE, NEW_CUBE, SHADOW, START, TRIP = 0x40E18, 0x40E1A, 0x40E14, 0x40EF4, 0x40E16
BRICKS, SPRITES = 0x51CB4, 0x4C220
# Where the game's screen decides: room, whom it is on.
KNOWN = {
    (3, (10176, 256, 16576)): 'a tank whose noise starts elsewhere when it is cut off below',
    (11, (11120, 1280, 9040)): 'a ship that is passed over, as its middle is too far below',
    (95, (29184, 1280, 19968)): 'two at one spot, whose order depends on who else is there',
    (95, (29696, 4352, 19968)): 'the same two',
}
MORE, MORE_SIZE = 0x02000000, 0x02000000


class Game:
    def __init__(self):
        sys.path.insert(0, TOOLS)
        from capstone import CS_ARCH_X86, CS_MODE_32, Cs
        from hqr import entries
        from l1render import L1Render
        from unicorn import UC_HOOK_INTR
        from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
        self.render = L1Render()
        self.e = e = self.render.e
        self.eax, self.eip, self.esp = UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
        self.entries, self.archives, self.files, self.open, self.answers = entries, {}, {}, [], {}
        e.uc.mem_map(MORE, MORE_SIZE)
        e.uc.hook_add(UC_HOOK_INTR, self.interrupt)

        def code(name): return Cs(CS_ARCH_X86, CS_MODE_32).disasm(e.mem(name, 9000), e.addr(name))

        def calls(name):
            out = []
            for i in code(name):
                if i.mnemonic == 'call' and i.op_str.startswith('0x'): out.append(int(i.op_str, 16))
                if i.mnemonic == 'ret': return out
        change = calls('ChangeCube')

        def after(name, n): return change[change.index(e.names[name]) + n]
        # In the order they are called: ClearScene frees memory after ClearExtra, two are about music, then InitGrille,
        # and RestartPerso; AffScene moves the sounds.
        clear, grid = after('LoadFicPerso', -1), after('InitDial', 3)
        self.restarts = after('SaveGame', 1)
        for quiet in ['HQ_StopSample', 'FadeToBlack', 'FadeToPal', 'Vsync', 'Flip', 'LoadFicPerso', 'InitDial', 'SaveGame', 'PlayMusic', 'SetComportement',
                      'GereAnimAction', 'SaveTimer', 'RestoreTimer', 'FlipBoxes', 'AddPhysBox', after('InitDial', 1), after('InitDial', 2),
                      self.restarts, *[c for c in calls(clear) if c != clear][1:3], calls('AffScene')[6]]:
            e.uc.mem_write(e.addr(quiet), b'\x31\xc0\xc3')
        for bad in ['Message', 'TheEnd']: self.answer(bad, self.stop)
        alloc, shrink = calls(grid)[1], calls(grid)[-2]
        self.answer(alloc, self.allocate)
        self.answer(shrink, lambda *_: 0)
        self.answer('OpenRead', self.open_read)
        self.answer('Read', self.read)
        self.answer('Seek', self.seek)
        self.answer('Close', lambda *_: 0)
        self.answer('HQR_Get', self.get)
        self.at, self.held = MORE, {}
        e.wr('Screen', self.allocate(W * H), '<I')
        e.wr('BufCube', self.allocate(64 * 64 * 25 * 2), '<I')
        e.wr(BRICKS, self.allocate(361472), '<I')
        corners = bytes(dict(entries('%s/RESS.HQR' % GAME))[3])
        e.wr('PtrZvExtra', self.allocate(len(corners)), '<I')
        e.uc.mem_write(e.rd('PtrZvExtra', '<I'), corners)
        e.wr('HQR_Anims', 1)
        e.wr(SPRITES, 2)
        e.wr(SHADOW, 0, '<h')
        e.wr(TRIP, -1, '<h')
        self.empty = self.at
        self.spot = [int(re.search(r'0x\w+', i.op_str).group(), 16) for i in code('Map2Screen') if i.op_str.startswith('dword ptr [0x')][:2]

    def answer(self, name, what):
        a = self.e.addr(name)
        self.e.uc.mem_write(a, b'\xcd\x80\xc3')
        self.answers[a + 2] = what

    def interrupt(self, uc, number, _):
        sp = uc.reg_read(self.esp)
        args = struct.unpack('<3I', uc.mem_read(sp + 4, 12))
        uc.reg_write(self.eax, self.answers[uc.reg_read(self.eip)](*args) & 0xFFFFFFFF)

    def stop(self, *args):
        raise SystemExit('the game stopped: %s' % [bytes(self.e.uc.mem_read(a, 60)).split(b'\0')[0] for a in args if 0x10000 < a < 0x60000])

    def allocate(self, size, to=0, *_):
        a, self.at = self.at, (self.at + size + 1024 + 15) & ~15
        if self.at > MORE + MORE_SIZE: raise SystemExit('out of memory')
        if to: self.e.uc.mem_write(to, struct.pack('<I', a))
        return a

    def open_read(self, name, *_):
        name = bytes(self.e.uc.mem_read(name, 100)).split(b'\0')[0].decode().split('\\')[-1].upper()
        if name not in self.files: self.files[name] = open('%s/%s' % (GAME, name), 'rb').read()
        self.open.append([self.files[name], 0])
        return len(self.open)

    def read(self, handle, to, size):
        f = self.open[handle - 1]
        data = f[0][f[1]:f[1] + size]
        self.e.uc.mem_write(to, data)
        f[1] += len(data)
        return len(data)

    def seek(self, handle, offset, how):
        offset -= (offset & 0x80000000) << 1
        f = self.open[handle - 1]
        f[1] = offset + (0, f[1], len(f[0]))[how]
        return f[1]

    def get(self, archive, index, *_):
        name = {1: 'ANIM.HQR', 2: 'SPRITES.HQR'}[archive]
        if name not in self.archives: self.archives[name] = dict(self.entries('%s/%s' % (GAME, name)))
        if (name, index) not in self.held:
            data = bytes(self.archives[name][index])
            self.held[name, index] = self.allocate(len(data))
            self.e.uc.mem_write(self.held[name, index], data)
        return self.held[name, index]

    def room(self, n):
        """Goes there, and says where everybody is."""
        e = self.e
        self.at, self.held, self.open = self.empty, {}, []
        # Not from a room, so that nothing is saved; the hero isn't there.
        e.wr(NEW_CUBE, n, '<h')
        e.wr(NUM_CUBE, n, '<h')
        # As GAMEMENU.C has it.
        e.call('SetIsoProjection', 311, 240, 512)
        e.call('SetPosCamera', 0, 0, 0)
        e.call('SetAngleCamera', 0, 0, 0)
        e.call('ChangeCube', limit=0)
        e.wr('ListObjet', -1, '<h', 0x18)
        out = []
        for i in range(1, e.rd('NbObjets')):
            flags, body = e.rd('ListObjet', '<H', OBJECT * i + 0x60), e.rd('ListObjet', '<h', OBJECT * i + 0x18)
            if body != -1 and not flags & 0x200: out.append(struct.unpack('<3h', e.mem(e.addr('ListObjet') + OBJECT * i + 0x1A, 6)))
        return out

    def screen(self, x, y, z):
        """The screen from that brick, and where the picture of brick 0 would be on it."""
        e = self.e
        for i, v in enumerate((x, y, z)): e.wr(START, v, '<i', 4 * i)
        e.call('AffScene', 1, limit=0)
        e.call('Map2Screen', -x, -y, -z)
        return e.mem(self.render.fb, W * H), *(e.rd(a) for a in self.spot)


def end_with(parent):
    """Stops this worker once its parent is gone, also in the middle of the game's code."""
    def watch():
        while os.getppid() == parent: time.sleep(1)
        os._exit(1)
    threading.Thread(target=watch, daemon=True).start()


def rooms(part):
    game, same, seen, pixels, wrong = Game(), 0, 0, 0, []
    out = subprocess.run([BLOOD, 'people', GAME], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True).stdout
    at, index = 0, 0
    while at < len(out):
        n, x0, y0, x1, y1 = struct.unpack_from('<5I', out, at)
        size, wide = (x1 - x0) * (y1 - y0) * 2, x1 - x0
        room, at, index = out[at + 20:at + 20 + size:2], at + 20 + size, index + 1
        if index % EVERY or index // EVERY % PARTS != part: continue
        # As hqr-blood counts.
        x0, y0 = x0 - 1512, y0 - 360
        left = game.room(n)
        while left:
            x, y, z = left[0]
            got, east, south = game.screen((x + 256) // 512, y // 256, (z + 256) // 512)
            want = bytearray(W * H)
            for row in range(max(0, y0 + south), min(H, y1 - 360 + south)):
                from_x, to_x = max(0, x0 + east), min(W, x1 - 1512 + east)
                if from_x >= to_x: break
                start = (row - south - y0) * wide + from_x - east - x0
                want[row * W + from_x:row * W + to_x] = room[start:start + to_x - from_x]
            bad = [(c, r) for r in range(TOP, BOTTOM) if got[r * W + LEFT:r * W + RIGHT] != want[r * W + LEFT:r * W + RIGHT]
                   for c in range(LEFT, RIGHT) if got[r * W + c] != want[r * W + c]]
            same, pixels = same + 1, pixels + (RIGHT - LEFT) * (BOTTOM - TOP)
            if bad: wrong.append((n, (x, y, z), len(bad), bad[0], bad[-1]))
            before = len(left)
            left = [p for p in left[1:] if not near(p, (x, y, z))]
            seen += before - len(left)
    return same, seen, pixels, wrong


def near(p, q):
    """Whether both are well within the screen when it is on `q`."""
    x, y, z = (a - b for a, b in zip(p, q))
    return abs((x - z) * 24 >> 9) < 150 and abs((x + z) * 12 - y * 30 >> 9) < 100


if __name__ == '__main__':
    with ProcessPoolExecutor(PARTS, initializer=end_with, initargs=(os.getpid(),)) as pool: results = list(pool.map(rooms, range(PARTS)))
    same, seen, pixels = (sum(r[i] for r in results) for i in range(3))
    wrong = [w for r in results for w in r[3]]
    known, wrong = [w for w in wrong if w[:2] in KNOWN], [w for w in wrong if w[:2] not in KNOWN]
    print("LBA1 people: %d of them on %d screens, %d pixels the same as the game's; %d more differ by what is on them" %
          (seen, same - len(wrong) - len(known), pixels - sum(w[2] for w in wrong + known), len(known)))
    if wrong or not seen:
        print('DIFFERENT: %d screens, first %s' % (len(wrong), sorted(wrong)[:40]))
        sys.exit(1)
