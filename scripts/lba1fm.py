#!/usr/bin/env python3
"""Checks LBA1's MIDI music against the game's own driver for a Sound Blaster 16, A32SP2FM.DLL.

    lba1fm.py HQR MUSIC LBA1DIR WORK

Runs the driver in an emulator on every piece of MIDI_SB.HQR, called as the game calls it (PlayMidi in MIDI.C), and on
made-up pieces that use what those don't: loops, bends, pedals, drums and more notes than there are voices. Everything that
it writes to the chip, and in which of its 120 turns a second, must be what `music notes` says. HQR and MUSIC are the
programs in build/, and WORK is a folder for the pieces. Needs the Python package unicorn.
"""
import os
import random
import struct
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor

HQR, MUSIC, GAME, WORK = sys.argv[1:5]
# The stack is below 64 KB: once a segment register is loaded, the emulator takes the stack for one of 16 bits.
STACK, DRIVER, HEAP, BACK = 0xf000, 0x10000, 0x20000, 0x100
PORT = 0x220
MADE_UP = 100
# Turns after which a piece that goes on for ever is left.
TURNS_MAX = 40_000


def library(path, base):
    """An LX library as it is in memory at `base`."""
    d = open(path, 'rb').read()
    head = struct.unpack_from('<I', d, 0x3c)[0]
    assert d[head:head + 2] == b'LX'
    at = lambda o: struct.unpack_from('<I', d, head + o)[0]
    page, shift, data = at(0x28), at(0x2c), at(0x80)
    objects = [struct.unpack_from('<6I', d, head + at(0x40) + 24 * i) for i in range(at(0x44))]
    starts, end = [], base
    for o in objects:
        starts.append(end)
        end += o[0] + 0xfff & ~0xfff
    out = bytearray(end - base)
    for o, start in zip(objects, starts):
        for p in range(o[4]):
            n, here = o[3] - 1 + p, start - base + p * page
            offset, size, flags = struct.unpack_from('<IHH', d, head + at(0x48) + 8 * n)
            if flags == 0:
                out[here:here + size] = d[data + (offset << shift):data + (offset << shift) + size]
            q, stop = (head + at(0x6c) + v for v in struct.unpack_from('<2I', d, head + at(0x68) + 4 * n))
            while q < stop:
                kind, how = d[q], d[q + 1]
                assert kind & 0x2f in (7, 8, 0x27, 0x28) and how & 3 == 0
                q += 2
                count = 1
                if kind & 0x20:
                    count, q = d[q], q + 1
                else:
                    places, q = struct.unpack_from('<h', d, q), q + 2
                into, q = (struct.unpack_from('<H', d, q)[0], q + 2) if how & 0x40 else (d[q], q + 1)
                to, q = (struct.unpack_from('<I', d, q)[0], q + 4) if how & 0x10 else (struct.unpack_from('<H', d, q)[0], q + 2)
                if kind & 0x20:
                    places, q = struct.unpack_from('<%dh' % count, d, q), q + 2 * count
                for place in places:
                    v = starts[into - 1] + to
                    struct.pack_into('<I', out, here + place, (v - (base + here + place + 4) if kind & 15 == 8 else v) & 0xffffffff)
    return bytes(out)


def played(job):
    """What the driver writes: (turn, register, value) each, and in how many turns the piece is done."""
    from unicorn import UC_ARCH_X86, UC_HOOK_INSN, UC_MODE_32, Uc
    from unicorn.x86_const import UC_X86_INS_IN, UC_X86_INS_OUT, UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP
    name, piece, bank = job
    code = bytearray(library(GAME + '/A32SP2FM.DLL', DRIVER))
    # It waits for the chip by reading a port 6 and 8 times after each write. That takes the emulator most of its time.
    wait = bytes.fromhex('ecfecc75fb')
    assert code.count(wait) == 2
    code = code.replace(wait, bytes.fromhex('90fecc75fb'))
    calls, at = {}, struct.unpack_from('<I', code)[0] - DRIVER
    while struct.unpack_from('<i', code, at)[0] != -1:
        number, to = struct.unpack_from('<II', code, at)
        calls[number] = to
        at += 8
    uc = Uc(UC_ARCH_X86, UC_MODE_32)
    uc.mem_map(0, 0x100000)
    uc.mem_write(DRIVER, bytes(code))
    out, now = [], [0, [0, 0]]

    def wrote(_, port, size, value, __):
        port -= PORT
        assert 0 <= port < 4 and size == 1
        if port & 1:
            out.append((now[0], (port >> 1) << 8 | now[1][port >> 1], value))
        else:
            now[1][port >> 1] = value
    uc.hook_add(UC_HOOK_INSN, wrote, aux1=UC_X86_INS_OUT)
    uc.hook_add(UC_HOOK_INSN, lambda *_: 0, aux1=UC_X86_INS_IN)

    def call(number, *args):
        uc.mem_write(STACK, struct.pack('<%dI' % (1 + len(args)), BACK, *(a & 0xffffffff for a in args)))
        uc.reg_write(UC_X86_REG_ESP, STACK)
        uc.emu_start(calls[number], BACK)
        assert uc.reg_read(UC_X86_REG_EIP) == BACK
        return uc.reg_read(UC_X86_REG_EAX)
    heap = [HEAP]

    def put(data):
        at = heap[0]
        uc.mem_write(at, data)
        heap[0] += len(data) + 15 & ~15
        return at
    about = call(100, 0, 0)
    kind, suffix, rate = struct.unpack_from('<I4s', uc.mem_read(about + 4, 8)) + struct.unpack('<I', uc.mem_read(about + 32, 4))
    assert (kind, suffix[:3], rate) == (3, b'OPL', 120), (kind, suffix, rate)
    # InitMidi.
    call(102, 0, PORT, -1, -1, -1)
    state = put(bytes(call(150, 0)))
    cache = call(153, 0) & 0xffff
    call(154, 0, put(bytes(cache)), cache)
    # PlayMidi.
    song = call(151, 0, put(piece), 0, state, 0)
    assert song == 0
    while (asked := call(155, 0, song) & 0xffff) != 0xffff:
        at = 0
        while bank[at + 1] != 255 and (bank[at + 1], bank[at]) != (asked >> 8, asked & 255):
            at += 6
        if bank[at + 1] == 255:
            return name, out, 0
        at = struct.unpack_from('<I', bank, at + 2)[0]
        call(156, 0, asked >> 8, asked & 255, put(bank[at:at + struct.unpack_from('<H', bank, at)[0]]))
    call(170, 0, song)
    # VolumeMidi( 100 ).
    call(177, 0, song, 100, 0)
    while call(174, 0, song) == 1 and now[0] < TURNS_MAX:
        now[0] += 1
        call(103)
    return name, out, now[0]


def made_up(seed, bank):
    """A piece with some of everything that the driver knows."""
    r = random.Random(seed)
    there, at = [], 0
    while bank[at + 1] != 255:
        there.append((bank[at], bank[at + 1]))
        at += 6
    own = r.sample([t for t in there if t[1] == 0], 12) + [t for t in there if t[1] == 127]
    number = lambda v: bytes([v >> 7 | 128, v & 127]) if v > 127 else bytes([v])
    out, open_loops = bytearray(), 0
    for c in range(1, 10):
        p, b = r.choice(own)
        out += bytes([0xb0 | c, 114, b, 0xc0 | c, p])
    crowd = r.choice([6, 30, 90])
    for _ in range(r.randrange(100, 700)):
        what, c = r.random(), r.randrange(16) if r.random() < .1 else r.randrange(1, 10)
        if what < .5:
            key = r.choice(own)[0] if c == 9 and r.random() < .9 else r.randrange(128) if r.random() < .1 else r.randrange(30, 90)
            out += bytes([0x90 | c, key, r.choice([0, 1, 40, 90, 127])]) + number(r.choice([0, 1, 5, 20, crowd, 3 * crowd]))
        elif what < .58:
            out += bytes([0xe0 | c, r.randrange(128), r.randrange(128)])
        elif what < .62:
            p, b = r.choice(there if r.random() < .1 else own)
            out += bytes([0xb0 | c, 114, b, 0xc0 | c, p])
        elif what < .78:
            out += bytes([0xb0 | c, r.choice([1, 7, 7, 10, 10, 11, 64, 64, 112, 121, 123, 5]), r.choice([0, 20, 63, 64, 90, 127])])
        elif what < .80 and open_loops < 4:
            out += bytes([0xb0 | c, 116, r.randrange(2, 4)])
            open_loops += 1
        elif what < .82 and open_loops:
            out += bytes([0xb0 | c, 117, 127, 1])
            open_loops -= 1
        elif what < .84:
            out += bytes([0xd0 | c, 5, 0xa0 | c, 60, 9, 0xff, 1, 3, 200, 1, 2])
        else:
            out += bytes([r.choice([0, 1, 3, 10, 40])])
    out += bytes([0xff, 0x2f, 0])
    chunk = lambda name, data: name + struct.pack('>I', len(data)) + data + bytes(len(data) % 2)
    timbres = struct.pack('<H', len(own)) + b''.join(bytes(t) for t in own)
    return chunk(b'FORM', b'XDIR' + chunk(b'INFO', b'\1\0')) + chunk(b'CAT ', b'XMID' + chunk(b'FORM', b'XMID' + chunk(b'TIMB', timbres) + chunk(b'EVNT', bytes(out))))


def main():
    bank = open(GAME + '/SAMPLE.OPL', 'rb').read()
    dump = subprocess.run([HQR, 'dump', GAME + '/MIDI_SB.HQR'], stdout=subprocess.PIPE, check=True).stdout
    jobs, at = [], 0
    while at < len(dump):
        slot, size = struct.unpack_from('<2I', dump, at)
        jobs.append(('%02d' % slot, dump[at + 8:at + 8 + size], bank))
        at += 8 + size
    pieces = len(jobs)
    assert pieces == 33
    jobs += [('made%02d' % n, made_up(n, bank), bank) for n in range(MADE_UP)]
    for name, piece, _ in jobs:
        with open(os.path.join(WORK, name + '.xmi'), 'wb') as f:
            f.write(piece)
    ours = subprocess.run([MUSIC, 'notes', GAME + '/SAMPLE.OPL'] + [os.path.join(WORK, j[0] + '.xmi') for j in jobs],
                          stdout=subprocess.PIPE, check=True).stdout
    at, writes, turns = 0, [0, 0], [0, 0]
    # The longest first, so that no process is left with one at the end.
    order = sorted(jobs, key=lambda j: -len(j[1]))
    with ProcessPoolExecutor(8) as pool:
        theirs = {name: (out, count) for name, out, count in pool.map(played, order)}
    for n, (name, _, _) in enumerate(jobs):
        count, last = struct.unpack_from('<2I', ours, at)
        mine = list(struct.iter_unpack('<IHBx', ours[at + 8:at + 8 + 8 * count]))
        at += 8 + 8 * count
        out, done = theirs[name]
        if mine != out or last != done:
            k = next((i for i, (a, b) in enumerate(zip(mine, out)) if a != b), min(len(mine), len(out)))
            sys.exit('piece %s: write %d of %d is %s, and the driver\'s, of %d, %s; done in turn %d, and the driver\'s in %d' % (
                name, k, len(mine), mine[k:k + 3], len(out), out[k:k + 3], last, done))
        writes[n >= pieces] += len(out)
        turns[n >= pieces] += done
    assert at == len(ours)
    print('same: %d writes to the chip in %d of LBA1\'s MIDI pieces, %d seconds, each in the same turn as by the game\'s own driver'
          % (writes[0], pieces, turns[0] / 120))
    print('same: %d writes in %d made-up pieces with loops, bends, pedals, drums and more notes than voices' % (writes[1], MADE_UP))


if __name__ == '__main__':
    main()
