# hqr-blood

An unpacker for HQR, the resource archives of Little Big Adventure 1 and 2, written in
[Blood](https://github.com/anomalyco/blood) 0.0.25 to test the language's claims on a real job, and a
window for looking through the games' sprites, bricks and rooms, and their 3D models as they move, and
for listening to their sounds and voices.

```sh
scripts/build.sh          # needs Blood, Rust, Clang and a checkout of lba2-classic-community
build/hqr-blood list FILE
build/hqr-blood extract FILE SLOT OUT
build/viewer ../assets    # or no folder, and it asks
scripts/page.sh           # the viewer as a web page, in build/page
scripts/verify.sh         # tests, lint, every entry against C++, damaged archives against Rust
scripts/bench.sh          # speed
```

The scripts look for the games' archives in `../assets` (`ASSETS`) and for lba2cc in
`../lba2-classic-community` (`LBA2CC`), and flade in `../flade` (`FLADE`). No game data belongs in this repository.

## The viewer

Give it the folder of either game, both, or one that holds them, up to two folders down; with none, it
asks. Of several copies of a game it takes the one with the most of its files. A set whose files aren't
there is left out, so LBA2's demo opens too, without its animated sprites.

With both games, Tab or a click on a title goes to the other one, at the same kind of set where it has
one. Keys 1 to 9 pick a set of the game you are in, and each set remembers what you chose.

Click a picture or use the arrow keys, Page Up and Page Down, Home and End; drag the slider to leaf
through. P plays LBA2's animated sprites, at 80 ms a frame, which is a guess and not the game's own
timing. A picture that can't be read is a red square, with the reason in the band below.
`viewer --shot OUT.png SET PICTURE DIR...` draws one frame to a file, no window, and `--explore` does
the same for an open room, model or island. SET counts from 0 in the order of the rows, LBA1's first.
`--size 1728x1080` before either makes the picture as large as such a window.

F goes to full screen and back. A larger window shows more pictures, somewhat larger, and more of the room
or island that is open; it can't be made smaller than 1024 by 710 points. In a window wider than about 1540
points an island is drawn at half the display's resolution, to keep flying smooth.

Click a chosen room again, or press Enter, to open it. Drag, scroll or use the arrow keys to move; a
mouse wheel or + and - zoom in whole steps; Page Down takes off the highest layer and Page Up puts it
back; Escape goes back. LBA1's outdoor places are rooms too. The people
and objects in a room aren't here, nor the pieces a game swaps in, such as a roof that opens.

LBA2's outdoors is under Islands, and opens the same way. Up and Down fly ahead and back, Left and Right
turn, Page Up and Page Down rise and sink. Drag or scroll to look around; a mouse wheel or + and - go
closer and further. The water moves as in the game. People, vehicles, rain and what the story hides at
its start aren't there, and the fog ends the view where the game's does.

A chosen model opens the same way. Drag, scroll or use the arrow keys to turn it, and a mouse wheel or
+ and - to zoom. It plays its animations, at the game's own speed: Page Down and Page Up go to the next
and the one before, and P stops and starts. The game's character table says which go with which, and
what for, up to its number 47; past that they are just "Animation". A model that several characters
share has the animations of all of them. It stays in place: the steps that an animation takes through
the world, and turns of the whole body, are left out.

All 469 of LBA2's models are here. Coloured glass tints what is behind it; with nothing behind, it is
drawn as over a black screen, so it comes out nearly black. LBA1's 132 have
another format, older drawing code (`old.blood`, `oldfill.blood`) and no textures. They are lit as
in the game's menus.

Sounds and voices show their shape, from first sample to last, so a short one looks as wide as a long
one; the length is under it. Enter, P or a click on the chosen one plays it, and again stops it. Under a
voice are the first words it says, and beside it the rest, as far as they fit: voice 7 of a file is text 7
of the same place in `TEXT.HQR`. The voices are those of the first language there is, English before
French, German, Spanish, Italian and Portuguese. LBA2's older GOG release has its voices inside a disc
image, which the viewer doesn't open; its newer one has them in `VOX`.

Only 22 of LBA2's 607 sounds have a name here, after what lba2cc's source calls the ones that the program
plays by itself. The rest, and all 230 of LBA1's, have only a number, and the viewer says so. Music isn't here.

LBA2's rooms have names when `scripts/build.sh` finds lba2cc's `docs/SCENES.md`; it writes them to
`build/names`, not into this repository, as the list they come from has no licence. LBA1's have only
numbers.

It looks like the games' menus, after the LBA2 menu prototype and the "LBA Classic UI" design system:
colours from LBA2's menu palette, one bevelled frame, plasma on the chosen row and red plasma on the
slider. The sea behind is LBA2's menu picture, read from your `SCREEN.HQR`; with LBA1 alone it is
dark blue. The plasma and the letters on the keys were made for this, not taken from lba2cc.

It uses `ui`, Blood's own GPU toolkit, and needs Xcode to build. Sounds play from memory through macOS's
`NSSound`, called from Blood in `speaker/`: Blood's `audio` package makes and reads sound files but has no way to play them. It has only been run on macOS.

## The web page

`build/page` is the same viewer in WebAssembly, 1.3 MB, for any plain web server. Choose or drop the folder
of your games: the page reads the files on your computer and sends nothing anywhere. Building it needs
LLVM's `wasm-ld`, which emscripten brings along; without it `scripts/build.sh` leaves the page out.

Blood's toolkit asks a "window" for everything it does, and here the window is `web/page/core.js`: it takes
the frames, `viewer.js` draws them on a canvas, and `web/web.blood` hands the program its files, clock and
sounds. The program is entered once and never returns. The page keeps the function it is given and calls
that for each frame. Of voices only the first language is read. In a window under 1024 by 710 points
everything is drawn smaller. Rooms have no names there, for the reason above.

`scripts/page_test.mjs` runs the page's program in Node and compares an open island, room and model of each
game with the desktop viewer, to the pixel; `verify.sh` includes it. `scripts/browser_test.mjs` opens the real
page in Firefox without a window and saves what it shows; Firefox is the only browser it has been run in. An
island held about 56 frames a second there.

Two things in Blood 0.0.25 got in the way. Its wasm build refers to a callback of the toolkit's waiting poll
as data where it is a function, and `wasm-ld` crashes on that, so the page hands over events by another way.
And it has no flag to export the table of functions, so `scripts/wasm-ld.sh` adds it.

## Results, 2026-12-28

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
in 10 of the views. `hurt-isles` draws islands with damaged files, which have to be drawn or refused.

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

## Where the code comes from

`rust/src/lz.rs` is copied unchanged from opar at 89e4cc3 (MIT OR Apache-2.0, texts in `rust/`).
`lz.blood` follows it. The programs in `cpp/` include lba2cc's GPL-2.0 `LZ.CPP`, `GRAPH.CPP`,
`SCALESPI.CPP`, `GRILLE.CPP`, `GRILLE_A.CPP`, `VOC_HEADER.CPP` and parts of `SAMPLE.CPP`, and flade's GPL-2.0 `voc.c`, from checkouts at build time; they are not copied here. `viewer/fonts/`
holds Zilla Slab Bold (SIL Open Font License, `OFL.txt` there). No licence has been chosen for the rest.

`model.blood`, `fill.blood`, `chop.blood`, `old.blood` and `oldfill.blood` are different: to be exact to the pixel they follow the
steps of lba2cc's `LIB386/OBJECT`, `3D` and `pol_work`, and of `LIB_3D` and `LIB_SVGA` in the LBA1
sources (GPL-2.0 too), closely, though no text is copied. Treat them,
and anything built with them, as GPL-2.0 if this is ever published.
