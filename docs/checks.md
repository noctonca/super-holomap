# How it was checked, and how fast it is

Measured on 2026-12-28.

MacBook Pro, M1 Pro, macOS 26.7. rustc 1.98.1, Apple clang version 21.0.0.
C++ is lba2cc's `ExpandLZ` at a51a79d8, which doesn't check its input.

**Correct.** All 33,098 entries in 28 archives (GOG, both games) come out byte for byte the same
from Blood, Rust and C++.

All 27,455 sprites and bricks also match lba2cc's own drawing code pixel for pixel, including which
pixels are see-through (`cpp/sprites.cpp`).

So do all 268 rooms, 120 from LBA1 and 148 from LBA2 (`cpp/rooms.cpp`). lba2cc is LBA2's code, so the
LBA1 rooms are given to it in LBA2's layout: that checks the drawing, but not against LBA1's own code.

All 469 LBA2 models match too, each from 32 sides, distances and heights at rest and 32 in a borrowed
pose (`cpp/models.cpp`). Both sides get the same texture page, shades and light, so that checks the drawing
and not those choices, which follow lba2cc's source. lba2cc fills shapes with arithmetic that cuts
where Blood's rounds; `chop.blood` makes up the difference.

All 2,083 LBA2 animations move their parts as lba2cc's code does (`cpp/moves.cpp`): each is run through
twice and compared at every frame and at two moments on the way to it, 25 MB of poses. A run stops at
a frame that takes no time, since two poses hold at once there. That cuts 27 of them short, 12 before
anything is compared.

Moving or zooming the largest rooms takes about 7.5 ms a frame, taking off a layer about 17 ms. The
window uses about 10% of one core when idle, for the plasma. Flying takes about 9 ms a frame.

LBA2's 14 islands, with their ground, sea, sky, moving water and the things that stand on them, match lba2cc's
own outdoor code (`cpp/isles.cpp`): 1,380 views, 20 for each square of land, from many sides, heights
and distances. Things that the story hides at its start are left out. lba2cc's corrected arithmetic is
used, which closes the hairline gaps that the 1997 game had between squares. In one place lba2cc itself
is corrected: its textured fill loses a carry that the game's assembly keeps, which changed 196 pixels
in 10 of the views. `MOON.ILE` has a layout of its own, which lba2cc has no reader for: it is given to it in
the other islands' layout. That checks the drawing and not that reading, but all
31,233 of its textured triangles have the texels of the same triangle in `EMERAUDE.ILE`, to within one.
`hurt-isles` draws islands with damaged files, which have to be drawn or refused.

LBA1's 132 models are compared with **the game itself**: `scripts/lba1.py` runs the drawing routine of the
1994 `RELENT.EXE` in an emulator, each model from 64 sides, distances and heights, half at rest and
half in poses of its own animations. All 8,429 views that fit its screen are the same to the pixel (19
don't fit). So are 21,264 poses, from each of its 516 animations run through twice. This needs `uv` and
two tools that load the program, from a folder outside this repository (`LBA1RE`); without that folder
`verify.sh` says it skipped this. One animation goes back to a frame past its end, where the game reads
whatever follows; here it stays at its last frame.

Every sound and voice is decoded as by others, sample for sample (`cpp/sounds.cpp`): 837 sounds and 4,585
voices, LBA2's in three languages, 8 hours in all. LBA1's are Creative Voice files, checked against flade's
decoder; LBA2's are WAV files, plain or IMA ADPCM, checked against lba2cc's. ffmpeg agreed on the 171 sounds
tried by hand, all 17 ADPCM ones among them. A long voice is in up to five pieces, joined here. The words
beside the voices follow the games' source and were only read through in places.

LBA1's 23 films are read out of the disc image and compared frame by frame (`cpp/films.cpp`): all 4,708 pictures
and their colours are those of flade's decoder, and of the drawing routines in LBA1's own C, which are compiled in.
The sounds that start and stop, the music and the fades are flade's too. What the game does and flade leaves
out, a fade in from the dark and a sound's new volume, is compared with a walk over the blocks that was
retyped from the game's `PLAYFLA.C`, which is weaker. The 66 sounds of `FLASAMP.HQR` match flade sample for
sample, and the list of the disc's files is flade's. How long a frame stays, 80 ms, follows the game's
source and isn't compared: flade shows them a little faster, 13 a second.

LBA2's 34 films are read by a C library, libsmacker, in the version lba2cc has. All 12,582 frames, with their
colours and each track's sound, are those of the older copy that flade has (`cpp/smacker.cpp`). Both come from
the same library, so a mistake they share wouldn't show. **That library is not safe on damaged files by itself**:
of 2,000 damaged copies of one film, given to it directly, 416 crashed it. `smacker/guard.blood` therefore checks a whole film
before the library sees it, and nothing it let through crashed: 1,000 copies in `verify.sh`, and 14,500 by hand with
an address sanitizer in the C too. Evidence, not proof. A film whose pictures alone are damaged is let through and shows what it can.
One film is also read in WebAssembly, and four of its frames are the same.

**Fast.** 66.9 MB of packed entries unpacked from memory, one thread, 8 turns of 5 rounds:

| Version | Median MB/s |
|---|---|
| C++, `-O2`, no input checks | 500 |
| Blood, release (overflow and bounds checks on) | 432 |
| Rust, release with overflow checks | 410 |
| Rust, release | 408 |

All of them copy a byte at a time and none is tuned. This says nothing about other kinds of code.

**Safe on this input.** 16,000 truncated or bit-flipped archives (4 archives, 4,000 each): no crash
and no hang, and the same verdicts and bytes as Rust. Evidence, not proof: Blood lists known gaps in
its ownership checker.

**Testable.** With `hi << 4` changed to `hi << 3`, every hand-written test still passed and the
round-trip property failed on its first seed. Blood cut the 70-byte input to 21 bytes, or 20 with a
bigger `--shrink-probes`. The archive reader is tested on an in-memory file system, with no change
to its code.

**Quick to check,** for a program this small; median of 8, each edit new:

| | Blood | Cargo (the Rust version) |
|---|---|---|
| Check, one-line edit to the decoder | 47 ms | 79 ms |
| Test, one-line edit to the decoder | 951 ms | 661 ms |
| Test, edit to `main` only | 398 ms | |
| Check, nothing changed | 9 ms | |

The two programs and their tests differ, so read the columns separately. After an edit to `main`,
10 of the 12 tests there were then came from the cache. The two property tests ran every time.
