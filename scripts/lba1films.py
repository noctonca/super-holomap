#!/usr/bin/env python3
"""Checks the sound of LBA1's films against the game's own sound driver.

    lba1films.py LBA1DIR TOOLS EVENTS WAVS NAME...

Runs W_SB16.DLL, the driver that the game ships with for 16 bits and two channels, in an emulator: `MixSample` for every
sound that EVENTS/NAME.events says the game starts, and then its `UpdateBuffer`, which mixes. What comes out has to be
what `reel play` wrote to WAVS/NAME.wav, but for its loudness. `hqr-c-player1` writes the events and the archive of the
sounds. TOOLS holds `hqr.py`, which is not part of this repository. Needs the Python package unicorn.
"""
import re
import struct
import sys

from unicorn import UC_ARCH_X86, UC_MODE_32, Uc
from unicorn.x86_const import UC_X86_REG_ESP

GAME, TOOLS, EVENTS, WAVS = sys.argv[1:5]
RATE, LOUDER = 22000, 4
STACK, RETURN, HEAP = 0x00F40000, 0x00EFF000, 0x01000000
MIXED = 0x02000000
# The driver counts the moments that it mixes at once in 16 bits.
PIECE = 60000


class Driver:
    """The one object of an LX file, with its fixups applied."""

    def __init__(self, path):
        raw = open(path, 'rb').read()
        h = raw.index(b'LX\0\0')
        u32 = lambda at: struct.unpack_from('<I', raw, h + at)[0]
        size, self.base, _, first, pages, _ = struct.unpack_from('<6I', raw, h + u32(0x40))
        assert u32(0x44) == 1 and first == 1
        code = bytearray()
        for page in range(pages):
            at, count, _ = struct.unpack_from('<IHH', raw, h + u32(0x48) + 8 * page)
            at = u32(0x80) + (at << u32(0x2C))
            code += raw[at:at + count].ljust(4096, b'\0')
        for page in range(pages):
            at, end = struct.unpack_from('<2I', raw, h + u32(0x68) + 4 * page)
            at, end = at + h + u32(0x6C), end + h + u32(0x6C)
            while at < end:
                kind, flags, where, target = struct.unpack_from('<BBhB', raw, at)
                at += 5
                assert flags & 3 == 0 and target == 1 and not kind & 0x20
                if kind & 15 == 2:
                    continue
                to = struct.unpack_from('<I' if flags & 16 else '<H', raw, at)[0]
                at += 4 if flags & 16 else 2
                where += page * 4096
                if where >= 0:
                    assert kind & 15 in (7, 8)
                    struct.pack_into('<I', code, where, (self.base + to if kind & 15 == 7 else to - where - 4) & 0xFFFFFFFF)
        self.uc = Uc(UC_ARCH_X86, UC_MODE_32)
        self.uc.mem_map(self.base, (max(size, len(code)) + 0xFFF) & ~0xFFF)
        self.uc.mem_map(STACK - 0x10000, 0x20000)
        self.uc.mem_map(RETURN, 0x1000)
        self.uc.mem_map(HEAP, 0x01000000)
        self.uc.mem_map(MIXED, 0x00100000)
        code = bytes(code)
        self.uc.mem_write(self.base, code)
        # The list of its functions is the first thing in it, in the order of LIB_WAVE's table.
        table = struct.unpack_from('<I', code, 0)[0] - self.base
        names = 'InitCard ClearCard AskVars MixSample GiveSampleInfo0 StopSample StopOneSample'.split()
        self.at = dict(zip(names, struct.unpack_from('<7I', code, table)))
        # After every change to its list the driver mixes, if its turn came meanwhile: pushad, call, popad.
        calls = {m.end() - 1 + struct.unpack('<i', m.group(1))[0] for m in re.finditer(rb'\x60\xe8(....)\x61', code, re.S)}
        assert len(calls) == 1
        start = calls.pop()
        self.at['UpdateBuffer'] = self.base + start
        # It begins with the size of a buffer and where one is: mov eax, 1024; mov edi, [CURRENT_BUFFER].
        size, to = struct.unpack('<x I 2x I', code[start:start + 11])
        assert code[start] == 0xB8 and code[start + 5:start + 7] == b'\x8b\x3d' and size == 1024
        self.uc.mem_write(to, struct.pack('<I', MIXED))
        # Its other uses, up to its end: mov ax, 1024 for every sound after the first, and mov ecx, 1024 for silence.
        end = start + 0x7D0
        self.sizes = [(start + 1, '<I')]
        self.sizes += [(start + m.start() + 2, '<H') for m in re.finditer(rb'\x66\xb8\x00\x04', code[start:end])]
        self.sizes += [(start + m.start() + 1, '<I') for m in re.finditer(rb'\xb9\x00\x04\x00\x00', code[start:end])]
        assert len(self.sizes) == 3
        self.heap = HEAP
        # How much it has mixed, and where each piece of that began.
        self.mixed, self.pieces = 0, []

    def keep(self, data):
        at = self.heap
        self.uc.mem_write(at, bytes(data))
        self.heap += len(data) + 15 & ~15
        return at

    def call(self, name, *args):
        self.uc.mem_write(STACK, struct.pack('<%dI' % (len(args) + 1), RETURN, *[a & 0xFFFFFFFF for a in args]))
        self.uc.reg_write(UC_X86_REG_ESP, STACK)
        self.uc.emu_start(self.at[name], RETURN)

    def mix(self, moments):
        """The next moments of what is playing."""
        out = b''
        while moments:
            self.pieces.append(self.mixed)
            some = min(moments, PIECE)
            for at, form in self.sizes:
                self.uc.mem_write(self.base + at, struct.pack(form, some))
            self.uc.ctl_remove_cache(self.base, self.base + 0x4000)
            self.call('UpdateBuffer')
            out += bytes(self.uc.mem_read(MIXED, some * 4))
            moments -= some
            self.mixed += some
        return out


def main():
    sys.path.insert(0, TOOLS)
    from hqr import entries
    bank = dict(entries(EVENTS + '/FLASAMP.HQR'))
    total, forgot, loudest = 0, 0, 0
    for name in sys.argv[5:]:
        mine = open('%s/%s.wav' % (WAVS, name), 'rb').read()
        assert mine[:4] == b'RIFF' and struct.unpack_from('<I', mine, 24)[0] == RATE
        mine = struct.unpack('<%dh' % ((len(mine) - 44) // 2), mine[44:])
        driver = Driver(GAME + '/W_SB16.DLL')
        kept, theirs = {}, b''
        for line in open('%s/%s.events' % (EVENTS, name)):
            what, at, number, *how = line.split()
            # The music isn't this driver's: see lba1flute.py.
            if what in ('music', 'fade'):
                continue
            at, number = int(at) * RATE // 1000000, int(number)
            theirs += driver.mix(at - len(theirs) // 4)
            if what == 'play':
                if number not in kept:
                    kept[number] = driver.keep(bank[number])
                pitch, times, left, right = map(int, how)
                driver.call('MixSample', number, pitch, times, 0, left, right, kept[number])
            elif number == -1:
                driver.call('StopSample')
            else:
                driver.call('StopOneSample', number)
        theirs += driver.mix(max(len(mine) // 2 - len(theirs) // 4, 0))
        theirs = struct.unpack('<%dh' % (len(theirs) // 2), theirs)[:len(mine)]
        assert len(theirs) == len(mine), '%s: %d and %d samples' % (name, len(mine), len(theirs))
        loudest = max(loudest, max(map(abs, theirs)))
        wrong = []
        for i, (a, b) in enumerate(zip(mine, theirs)):
            if a != max(-32768, min(32767, b * LOUDER)):
                wrong.append(i // 2)
        # Where the driver goes on after a piece, it can have forgotten the last sample that it smooths between, until the next.
        near = {c + k for c in driver.pieces for k in range(12)}
        far = [i for i in wrong if i not in near]
        forgot += len(set(wrong)) - len(set(far))
        total += len(mine) // 2
        if far:
            print('%s: %d moments differ, the first at %d: %s and %s' % (name, len(set(far)), far[0], mine[far[0] * 2:far[0] * 2 + 2], theirs[far[0] * 2:far[0] * 2 + 2]))
            sys.exit(1)
    print("same: %d moments of the sound of %d LBA1 films, as the game's own driver mixes them, but for %d where it had just begun a piece; the loudest is %d of 32767"
          % (total, len(sys.argv) - 5, forgot, loudest))


main()
