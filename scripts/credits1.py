#!/usr/bin/env python3
"""Checks LBA1's end credits against the game's own program.

    credits1.py BLOOD LBA1DIR TOOLS

RELENT.EXE enters scene 119 in an emulator, as people1.py has it, and everybody there, Twinsen included, moves and lives by its
own DoDir, DoTrack, DoAnim and DoLife (cpp/credits1.c calls them as MainLoop does). Its life scripts set up the camera and write
the texts, and AffScene draws. Every step's picture has to be what `hqr-blood credits` writes. TOOLS and the packages are as for
lba1.py.
"""
import struct
import subprocess
import sys

sys.dont_write_bytecode = True
import lives1
import walks1
from people1 import BLOOD, GAME, OBJECT, W, H

SCENE, FONT = 119, 1
# These have no names in TOOLS: what InitDial reads the order of the texts into, whether it opens the voices, the language, and SetFont.
ORDER, VOICES, LANGUAGE, SET_FONT = 0x411CC, 0x411D0, 0x41154, 0x28C72


class Game(walks1.Game):
    def __init__(self):
        super().__init__(source='credits1.c')
        e = self.e
        e.uc.mem_map(lives1.LIVES, lives1.SIZE)
        for name in ('LoadFicPerso', self.restarts, 'SetComportement', 'FlipBoxes', 'AddPhysBox'): e.uc.mem_write(e.addr(name), self.image(e.addr(name), 5))
        for quiet in ['TestRestoreModeSVGA', 'HitObj', 'Speak', 'GiveExtraBonus', 0x18100, 'CopyBlockPhys', 'CopyBlockPhysClip']: e.uc.mem_write(e.addr(quiet), b'\x31\xc0\xc3')
        self.takes('Dial', 'InitIncrustDisp')

    image = lives1.Game.image

    def starts(self):
        e = self.e
        for name in ('BufferAnim', 'PtrBufferAnim'): e.wr(name, lives1.LIVES + lives1.SIZE - 0x2000, '<I')
        e.uc.mem_write(e.addr('ListFlagGame'), bytes(255))
        self.enter(SCENE)
        # The scene asks for its texts by itself, but not before there is room for them.
        e.uc.mem_write(e.addr('InitDial'), self.image(e.addr('InitDial'), 5))
        font = bytes(dict(self.entries('%s/RESS.HQR' % GAME))[FONT])
        e.wr('LbaFont', self.allocate(len(font)), '<I')
        e.uc.mem_write(e.rd('LbaFont', '<I'), font)
        for at in ('BufText', ORDER): e.wr(at, self.allocate(50000), '<I')
        e.wr(VOICES, 0)
        e.wr(LANGUAGE, 0)
        # Only the US game is called Relentless.
        e.wr('Version_US', 0, '<h')
        e.call(SET_FONT, e.rd('LbaFont', '<I'), 2, 8)
        e.call(walks1.CODE + self.found['begins'], 0, limit=0)

    def step(self):
        e = self.e
        if not e.call(walks1.CODE + self.found['goes_round'], limit=0): return None
        first = e.rd('FirstTime', '<h')
        e.call('AffScene', first, limit=0)
        e.wr('FirstTime', 0, '<h')
        return e.mem(self.render.fb, W * H)


if __name__ == '__main__':
    want = subprocess.run([BLOOD, 'credits', GAME, '1'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True).stdout
    size = 4 + W * H
    game, same, wrong, step = Game(), 0, [], 0
    game.starts()
    while (got := game.step()) is not None:
        mine = want[step * size + 4:(step + 1) * size]
        step += 1
        if got == mine: same += 1
        else: wrong.append((step, sum(a != b for a, b in zip(got, mine)) if mine else -1))
    print('LBA1 credits: %d of %d steps the same as in the game' % (same, step))
    # The step that ends them has no picture.
    if wrong or step != len(want) // size - 1:
        print('DIFFERENT: %d steps, of %d here; steps and pixels:' % (len(wrong), len(want) // size), wrong[:40])
        sys.exit(1)
