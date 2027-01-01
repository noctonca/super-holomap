#!/usr/bin/env python3
"""Compares how hard the MCP server says Twinsen's weapons hit, and his first clovers, with the games' sources and files:
fights.py SERVER ASSETS LBA1_SOURCES LBA2_SOURCES"""
import os, re, struct, subprocess, sys

server, assets, old, new = sys.argv[1:]
FISTS, BALL, DART, HIT = 17, (9, 21), 27, 5
# The bytes after an action's frame, and where its force is among them (`GereAnimAction` in FICHE.C and FICHE.CPP).
SIZES = {0: 0, 5: 1, 6: 2, 7: 4, 8: 11, 9: 7, 10: 9, 11: 7, 12: 11, 13: 2, 14: 12, 15: 0, 16: 0, 17: 0, 18: 15, 19: 15, 20: 11, 21: 12, 22: 9, 23: 16,
         26: 7, 27: 7, 28: 1, 29: 0, 30: 6, 31: 0, 32: 2, 33: 0, 34: 1, 35: 0, 36: 4, 37: 0, 38: 0, 39: 7, 40: 8}
FORCE = {5: 0, 18: 14, 23: 15}


def text(path): return open(path, encoding='latin-1').read()


def unpack(path):
    data = open(path, 'rb').read()
    for at in struct.unpack_from('<%dI' % (struct.unpack_from('<I', data)[0] // 4), data):
        if at == 0 or at >= len(data): yield b''; continue
        size, packed, kind = struct.unpack_from('<IIH', data, at)
        s, out, i = data[at + 10:at + 10 + packed], bytearray(), 0
        if kind == 0: yield s[:size]; continue
        while len(out) < size:
            flags = s[i]; i += 1
            for k in range(8):
                if len(out) >= size: break
                if flags >> k & 1: out.append(s[i]); i += 1; continue
                w = s[i] | s[i + 1] << 8; i += 2
                for _ in range((w & 15) + kind + 1): out.append(out[-(w >> 4) - 1])
        yield bytes(out[:size])


def forces(person, wide, use):
    """The forces in the actions of a character's animation."""
    at = 0
    while at < len(person) and person[at] != 255:
        w = 1 if wide and person[at] == 3 else 0
        number, length = person[at + 1] + (person[at + 2] << 8 if w else 0), at + 2 + w
        if person[at] == 3 and number == use:
            a, i, out = person[length + 3:length + person[length]], 1, set()
            for _ in range(a[0]):
                size = {**SIZES, 10: 4, 11: 6}[a[i]] if not wide else SIZES[a[i]]
                if a[i] in FORCE: out.add(a[i + 2 + FORCE[a[i]]])
                i += 2 + size
            return out
        at = length + person[length]
    return set()


def one(found):
    assert len(found) == 1, found
    return [found.pop()] * 5


def numbers(pattern, source): return [int(n) for n in re.search(pattern, source, re.S).group(1).split(',')]


# LBA1: fists and ball in FICHE.C, the saber in FILE3D.HQR with all four behaviours.
fiche = text(old + '/FICHE.C')
ball = [int(n) for n in re.findall(r'force = (\d+) ;', fiche[fiche.index('ThrowMagicBall('):fiche.index('MagicBallType =')])]
people = old_people = list(unpack(assets + '/lba1-gog-dosbox/FILE3D.HQR'))[:4]
want = {1: {'fists': numbers(r'MagicHitForce\[\] = \{([^}]*)\}', fiche), 'Magic Ball': ball[:1] + ball, 'Magic Saber': one(set().union(*[forces(p, False, 23) for p in people]))}}
first = {1: (int(re.search(r'NbFourLeafClover = (\d+)', text(old + '/PERSO.C')).group(1)), int(re.search(r'NbCloverBox = (\d+)', text(old + '/PERSO.C')).group(1)))}
# LBA2: named in COMMON.H, the rest with the characters in RESS.HQR.
named = {k: int(v) for k, v in re.findall(r'#define\s+(\w+)\s+(\d+)', text(new + '/COMMON.H'))}
fiche = text(new + '/FICHE.CPP')
def levels(name): return [named[n.strip()] for n in re.search(name + r'\[\] = \{([^}]*)\}', fiche).group(1).split(',')]
table = list(unpack(assets + '/lba2-gog-dosbox/RESS.HQR'))[44]
at = list(struct.unpack_from('<4I', table)) + [struct.unpack_from('<I', table, 16)[0]]
people = [table[at[i]:at[i + 1]] for i in range(4)]
def use(n): return one(set().union(*[forces(p, True, n) for p in people]))
want[2] = {'fists': levels('MagicHitForce'), 'Magic Ball': levels('MagicBallHitForce'), 'darts': [named['DEGATS_DART']] * 5, 'blowpipe': use(named['GEN_ANIM_SARBACANE']) if 'GEN_ANIM_SARBACANE' in named else use(35),
           'Blowtron': use(45), 'laser pistol': use(38), "Emperor's Sword": use(23)}
first[2] = (named['NB_CLOVER_DEFAULT'], named['NB_CLOVER_BOX_DEFAULT'])
for game, folder in ((1, 'lba1-gog-dosbox'), (2, 'lba2-gog-dosbox')):
    said = subprocess.run([sys.executable, os.path.dirname(__file__) + '/try_mcp.py', server, assets + '/' + folder, 'rules', '{"game":%d}' % game],
                          capture_output=True, text=True, check=True).stdout
    got = {}
    for name, cells in re.findall(r'^  ([A-Z\'a-z ]+): ([\d, ]+?(?: at any level)?)$', said, re.M):
        got[name] = [int(cells.split()[0])] * 5 if 'any' in cells else [int(n) for n in cells.split(',')]
    assert got == want[game], (game, got, want[game])
    assert re.search(r'starts with %d clovers? and %d boxes' % first[game], said), (game, first[game])
def flights(person, wide):
    """Angle, speed and weight of the ball as it leaves (`throw_magic`)."""
    at = 0
    while person[at] != 255:
        w = 1 if wide and person[at] == 3 else 0
        number, length = person[at + 1] + (person[at + 2] << 8 if w else 0), at + 2 + w
        if person[at] == 3 and number == 15:
            a, i = person[length + 3:length + person[length]], 1
            for _ in range(a[0]):
                if a[i] == 9:
                    _, angle, speed, weight = struct.unpack_from('<hhhB', a, i + 2)
                    return round(angle * 360 / (4096 if wide else 1024) * 2) / 2, speed, weight
                i += 2 + (SIZES if wide else {**SIZES, 10: 4, 11: 6})[a[i]]
        at = length + person[length]


one_, two = [flights(p, False) for p in old_people], [flights(p, True) for p in people]
assert one_ == two and [f[1] for f in two] == [100, 105, 110, 100] and [f[2] for f in two] == [16, 14, 12, 35], (one_, two)
assert [f[0] for f in two] == [10.5, 7, 3.5, 50.5] or [f[0] for f in two] == [10.5, 7, 3.5, 50], two
for path, patterns in ((old + '/EXTRA.C', [r'LifePoint \+= ptrextra->Divers +;', r'LifePoint > 50 ', r'MagicPoint \+= ptrextra->Divers\*2 ', r'TimeOut = 50 \* 20']),
                       (old + '/OBJECT.C', [r'>= 8 \* SIZE_BRICK_Y', r'>= 16 \* SIZE_BRICK_Y']),
                       (new + '/EXTRA.CPP', [r'LifePoint \+= ptrextra->Divers\*5', r'MagicPoint \+= ptrextra->Divers\*2 ', r'TimeOut = 1000 \* 20']),
                       (new + '/OBJECT.CPP', [r'>= 8 \* SIZE_BRICK_Y', r'>= 16 \* SIZE_BRICK_Y', r'LifePoint -= 5;']),
                       (new + '/COMMON.H', [r'MAX_LIFE_POINTS\s+255'])):
    for p in patterns: assert re.search(p, text(path)), (path, p)
print("same: what hearts, flasks and falls do in both sources, and how the ball leaves in each behaviour, which is the same in both games")
print("same: how hard each of Twinsen's weapons hits at each magic level, %d in LBA1 and %d in LBA2, and his first clovers, as the games' sources and files have them" % (len(want[1]), len(want[2])))
