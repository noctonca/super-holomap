# How it was checked, and how fast it is

Measured on 2026-12-28. `scripts/verify.sh` does these checks, but for what is said to be done by hand. What it has no files or tools for it
skips, and lists at its end. It compares all that it finds, but how many entries, sprites, bricks, sounds and voices that is, and how
many views and poses of LBA1's models, it doesn't demand.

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

So do LBA2's 99 objects, in the same 64 views each. One of them has a fill that no character has, a texture that follows
the depth without light. Which are in the inventory, and which text names each, was read in lba2cc's source and isn't
compared with anything.

The 48 full-screen pictures, 9 from LBA1 and 39 from LBA2, are the same to the byte, each with its palette
(`cpp/screens.cpp`). The functions that show a picture are cut out of the games' sources, `EffectPcx` of lba2cc and
`RessPict` of lba1-classic, and run: what they put on the screen and in the palette is compared, so a picture in the
palette of another is found. Both read the archives with lba2cc's reader. LBA1's menu has no such function: that it is in
the main palette is written out again in the program, from the source, which proves less. LBA2 shows its menu, slate and
CD-ROM pictures in the main palette, not their own. No pixel of them has a colour that differs between the two, which was
measured once by hand and isn't in the script. The names aren't compared.

All 2,083 LBA2 animations move their parts as lba2cc's code does (`cpp/moves.cpp`): each is run through
twice and compared at every frame and at two moments on the way to it, 25 MB of poses. A run stops at
a frame that takes no time, since two poses hold at once there. That cuts 27 of them short, 12 before
anything is compared.

Moving or zooming the largest rooms takes about 7.5 ms a frame, taking off a layer about 17 ms. The
window uses about 10% of one core when idle, for the plasma. Flying takes about 9 ms a frame.

LBA2's 14 islands, with their ground, sea, sky, moving water and the things that stand on them, match lba2cc's
own outdoor code (`cpp/isles.cpp`): 1,380 views, 20 for each square of land, from many sides, heights
and distances. Then the same number twice with lba2cc's `fix_near_scenery`, which **C** switches on: near things cut, and somebody
there to be seen, half of the time behind something. In 526 of these 2,760 something is drawn see-through. Things that the story hides at its start are left out. lba2cc's corrected arithmetic is
used, which closes the hairline gaps that the 1997 game had between squares. In the first views, and in the outdoor scenes below,
its `fix_near_scenery` is off: what comes too near the eye is left out, as in 1997. The comparison
found a bug in lba2cc: its textured fill lost a carry that the game's assembly keeps, which changed 196 pixels
in 10 of the views. lba2cc has fixed it since. `MOON.ILE` has a layout of its own, which lba2cc has no reader for: it is given to it in
the other islands' layout. That checks the drawing and not that reading, but all
31,233 of its textured triangles have the texels of the same triangle in `EMERAUDE.ILE`, to within one.
`scripts/fights.py` compares how hard each of Twinsen's weapons hits, and the clovers he starts with, with both games' sources and with his
animations in the files. What a hit then takes off was read in `HitObj` and isn't run.
It also looks up hearts, flasks and falls in the sources, and compares how the Magic Ball leaves in each behaviour in both games' files. Which bonus
is chosen, and who sees Twinsen, was only read. The page's test points at everything in Twinsen's house and has to find what is hidden there.

`scripts/items.py` compares what sort of thing each object is that Twinsen carries with both engines' sources: they act on just those that are said to do something when they are chosen, 8 in LBA1 and 15
in LBA2, LBA2's table shows an amount or a bar for the same ones, and scripts wait for every key item and for nothing that is worn, counted or only had.

What people, things and scenery are can't be checked that way, as the files don't say. Every model on the islands was looked at twice, the second time with its name beside it, and signs were
compared with the places where a text can be read. Unclear sprites were looked at in their scenes while these go on, and the last island models with somebody who knows the games and with the scripts around them:
what looked like a lamp on a post is the burgermaster's name plate, by the text in front of it. The tests only hold that no number has two names and that every kind exists.

`hurt-isles` draws islands with damaged files, which have to be drawn or refused.

LBA1's 132 models are compared with **the game itself**: `scripts/lba1.py` runs the drawing routine of the
1994 `RELENT.EXE` in an emulator, each model from 64 sides, distances and heights, half at rest and
half in poses of its own animations. All 8,429 views that fit its screen are the same to the pixel (19
don't fit). So are 21,264 poses, from each of its 516 animations run through twice. The 28 objects are the same to the pixel too, in 1,792 views. This needs `uv` and
two tools that load the program, from a folder outside this repository (`LBA1RE`); without that folder
`verify.sh` says it skipped this. One animation goes back to a frame past its end, where the game reads
whatever follows; here it stays at its last frame.

The holomap matches lba2cc's own code (`cpp/holomap.cpp`): the 305 places, the points of the four globes, the
view the game finds for each place, 240 globes with up to 8 arrows each (four planets, five distances, two zooms,
three sizes of picture) and the 13 plans, each eight times with all its arrows. The arrows are put over places
chosen here, not by a story. Not compared: the models of the buggy and the Dino-Fly, which are only read, and Twinsen, who is
left out. The depths of a globe follow the fog of the island the game was last on; one fixed fog is used on both
sides. LBA1's journeys are found by the game's own function, but aren't drawn, and their vehicles are just read.
`hurt-holomap` damages LBA2's in 2,000 ways, and each is drawn or refused.
LBA1's holomap is compared with the game itself: `scripts/lba1_globe.py` runs the whole `HoloMap` of `RELENT.EXE` in an
emulator, on 12 visits with from 2 to all 120 arrows and Twinsen in a different place each time. Keys are pressed at given times: to the next
arrow, back before it is there, and turning by hand. All 480 pictures that it copies to the screen are the same to the pixel, 301 by 281
each. The screen's hardware, files, texts and the clock are answered by the script. Not compared: the sea's moving
colours, the names, and what only the viewer does: other sizes and distances, dragging, going the short way, and the square at rest.
How LBA2's holomap moves (`roam.blood`) is compared with the game's functions too, by `hqr-blood roam`: 200 turns to a
place, step by step; 600 pictures of the globes while they are turned past their places, with the chosen place, its
swinging arrow and the frame that closes and blinks around it; the place that each of the four keys goes to from each
place of the plans, 888 in all; and the 124 pictures of two plans growing. The part of the game's program that calls
these, its loop for the globe, isn't run: `cpp/holomap.cpp` calls them in its order. Not compared, but tested with
numbers worked out from the source: how fast a name is spelled. That a globe goes the short way, is dragged, zoomed or
turns by itself is not the game's.
Every text of both games, 15,067 in all, is found by the games' own functions. All these were compared on the older GOG
releases.

Every sound and voice is decoded as by others, sample for sample (`cpp/sounds.cpp`): 837 sounds and 4,585
voices, LBA2's in three languages, 8 hours in all. LBA1's are Creative Voice files, checked against flade's
decoder; LBA2's are WAV files, plain or IMA ADPCM, checked against lba2cc's. ffmpeg agreed on the 171 sounds
tried by hand, all 17 ADPCM ones among them. A long voice is in up to five pieces, joined here. The words
beside the voices follow the games' source. Which voice an island's text has is compared with both games' own `InitDial`, `FindText` and
`Speak` (`cpp/lines.cpp`): for all 871 texts of LBA1's islands and 1,182 of LBA2's the voice starts at the same place in the same file, in English. From the CD's image in GOG's older LBA2
they come out as from the newer release's folder, on the Mac and on the page.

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
The web page reads them with the same C in WebAssembly, which `scripts/page_test.mjs` compares with the desktop's ([more](web.md#the-films)).

**A game and its CD in two folders.** `verify.sh`'s part `copies` puts each game's CD image in a folder beside the rest of its files. The pages of films,
voices and music are then the same as with all in one folder, and the web page finds the same files. It also opens the demos of both games, whose holomaps aren't complete, and finds
that they are demos.

**How films are played.** `reel play` runs whole films through the part that the viewer plays them with (`player/`), on a clock it is given, and
writes the picture and colours for every thousandth of a second, and the sound. For LBA1 that is compared with the game's own loop,
its fades and its drawing (`PLAYFLA.C`, `AMBIANCE.C`, `ADFLI_A.C`), compiled into `cpp/player1.c` on a clock that moves only when the game waits: all 6,186 changes on
the screen in 23 films come at the same thousandth. One line is changed there: the source as it is would stop no sounds where the shipped
program stops all. The clock itself is ours: a tick of 20 ms, and a screen of 70.086 pictures a second. The sounds that the
loop starts and stops are then given to `W_SB16.DLL`, the sound driver that LBA1 ships with, run in an emulator
(`scripts/lba1films.py`), and what it mixes is, but for its loudness, ours: 8,722,560 moments, except 114 just after the driver
began a new piece, where it can forget the sample before.

The same loop says when a film starts the game's music and lets it fade, which two do. `scripts/lba1flute.py` adds that piece, as it is under Sounds, to the film's sound
from then on, and has the same samples as ours. How loud the sound card played the one beside the other isn't known, so both are as they are elsewhere in the viewer.

For LBA2, `cpp/player2.cpp` takes the pictures from flade's libsmacker and mixes the sound with lba2cc's own code (`PushCurrentFrameVideoAudio`).
`verify.sh` does four films, among them the introduction with its voice; all 34 were the same by hand. A frame stays for
the 66.66 ms that the file says; lba2cc drops the part after the point. A jump back to the start and four to random times in each film
show what playing did. (The first found a fault: some of LBA2's films leave parts of their first picture as they were, which libsmacker doesn't blacken when it starts again.)
That the viewer keeps the picture at the speaker's place is only tested with a made-up speaker (`viewer/tab_films_tests.blood`). Nobody has yet
compared by ear.

A frame of an open film takes about 5 ms to read, draw and show at 1024 by 710. The introduction, 76 MB, opens in half a second, with no
frame of the window longer than 70 ms; LBA1's longest in 45 ms.

**Music.** The Ogg Vorbis reader is written in Blood (`vorbis.blood`). All 25 files of LBA2's newer release and the one of the older are
decoded beside stb_vorbis, in the copy that lba2cc has (`cpp/music.cpp`): of 157,709,332 samples 89,865 are off by 1, the rest are the same, as
the last rounding may differ. libvorbis agreed by hand, also to within 1. LBA2's 24 WAV files are the same as by lba2cc's
decoder, 116,886,996 samples. LBA1's nine tracks are the bytes of the disc's image. 60 jumps in each piece give the same sound as reading up to there; `verify.sh` does those of LBA2's older release.
Damaged Vorbis files are played or refused: 500 copies in `verify.sh`, 80,150 by hand. Evidence, not proof.

In GOG's LBA1 the cue sheet is 2 seconds late from track 3 on, so by the sheet each piece would lose its start and end with the next one's.
The viewer starts them where the sound does. The first three sectors there are broken, a gap and a loud click,
and are left out, 0.04 s. Beside a copy of the CD, whose sheet is right, 98.2% of the samples are the same and the tracks begin at most 0.05 s apart.

**LBA1's MIDI music.** Three parts are written in Blood: what reads the notes (`xmidi.blood`), what the game's driver for the Sound Blaster 16 does with
them (`fm.blood`), and the chip (`opl3.blood`). `SETUP.LST` and GOG's settings say that the driver is `A32SP2FM.DLL`. `scripts/lba1fm.py` runs that
file itself in an emulator, called as the game calls it, for all 33 pieces, 42 minutes. All 553,032 numbers that it writes to the chip are the same here, in the same
order and in the same of its 120 turns a second. So are 1,158,556 in 100 made-up pieces with what the real ones don't have: loops, pitch bends and more
notes than voices. How far apart the writes within a turn are isn't compared: the driver waits about 20 microseconds after each, and here each takes one sample, which is as long.
The emulated driver doesn't wait, and its handling of values from the program's memory and of channels lent to sounds, which the game's pieces don't use, isn't here.

The chip is a translation of Nuked OPL3, and is compared with the original (`cpp/opl3.c`): 100,554,064 samples of the 29 pieces that differ are the same, and so
are those of 40 lots of made-up writes to any register. The chip's rhythm mode, which the driver never turns on, is left out. That Nuked OPL3 sounds like the real chip is
others' work and wasn't checked here, and what the card does to the chip's sound isn't imitated. Nobody has yet listened beside a real card. `verify.sh` does all this in its part `midi`, in 12 seconds.

The chip is made about 150 times as fast as it plays, and 115 times in WebAssembly. How it was is kept every 2 seconds, so a jump takes at most 17 ms, or up to 2 seconds, in slices
of 8 ms, to a place that nothing has read yet.

The web page reads the music with the same Blood in WebAssembly, which is compared with the desktop's ([more](web.md#how-it-is-checked)).

What the speaker is given is checked through macOS's own sound engine, playing into memory (`speaker/stream_tests.blood`), and the viewer's part with a
made-up speaker (`viewer/tab_music_tests.blood`). Nobody has yet listened. Opening the longest Vorbis piece takes about 13 ms, a jump mostly under 1 ms and at most 6. A
frame of a playing piece takes 3 to 7 ms on average, and up to 12 more on the sheet while the waves are being read. How long a real speaker takes to start wasn't measured.

Every scene of both games, 120 and 222 of them, is read as the games' own loaders read it (`cpp/scenes.cpp`,
`cpp/scenes1.c`): `LoadScene` of lba2cc and of lba1-classic runs on the same files, and every light, sound, actor,
zone, point and patch is compared as text, with where each script starts and where the scene ends. The bytes
the loaders skip are not compared. The games' own code (`StartInitAllObjs`) then says which model, animation or sprite each of the
4,011 actors shows at the start, and `InitGrille` and `InitGrilleExt` which room or island goes with the scene.
All of them are in the files. LBA2's loader changes a few values as it reads (a turning speed, some values of zones);
`scene.blood` keeps the file's, and `hqr scenes` makes the same changes, written again there, before comparing.
Where an actor goes in a room is compared with lba2cc's projection for LBA2. LBA1's is assembly, so `cpp/scenes1.c` has it
written again, and `scripts/lba1.py` runs the original in `RELENT.EXE` for the 729 models. How the corner of a sprite and
the window of a sliding door follow from that is written again on both sides, from the drawing code, for LBA1, and so is that of
windows and animated sprites for LBA2. Places on islands are only checked to be on squares with land. An actor
that the story hides or changes as soon as the scene runs is still shown as the scene starts it.

**What the story shows and hides.** Which things are on an island by then, and which of two islands it is, is the rule of lba2cc's `FixeObjetsDecorsInvisibles` and `InitGrilleExt`, read and not run.
At each of the guide's 64 steps its island is the one that rule gives for the story there. The page's test goes to the step where the shuttle crashes and clicks on it.

**Scenes outdoors with their people.** LBA2's 74 scenes outdoors have 664 people and things besides those that have no look, 129 of them hidden.
`cpp/outdoors.cpp` draws each scene with lba2cc's own `LoadScene`, `InitGrilleExt`, `StartInitAllObjs` and `AffScene`, with shadows off and without the hero,
and all is the same to the pixel in 1,850 views, 25 of each scene, from which 530 of the 535 that aren't hidden are seen; 7,400 views were the same by hand.
A scene's own square is the one looked at, as in the game. What the viewer shows is more: the people of all scenes of an island at once, which the
game never does, so that is only checked a scene at a time. This found two faults in the land that its own check
had missed: the sea under a square with no other beside it, and light that slips below 0 on a wall.

Everybody in those scenes also walks alone for a minute from the start of their track and from each label, 7,429 walks, by lba2cc's own `DoDir`, `DoTrack`
and `DoAnimExt` (`hqr-cpp-outdoors LBA2DIR walks`) and by `walk_land.blood`: over slopes, through water one can stand in, along slopes nobody can climb,
and past, under or onto the boxes of what stands there. All steps are the same. With any one of those rules taken out on purpose between 6 and 583 walks differ, but three
that no walk meets: which of two blocks one above the other is stood on, the four corners under a thing that falls, and those of one that leaves water.
`page_test.mjs` flies over an island on the page, takes its people away and back, goes through 12 of them with S, and clicks one.

**Rooms with their people.** All 148 rooms of LBA2 with the 1,413 people and things in them are the same to the pixel as lba2cc
draws them (`cpp/people.cpp`): its own `LoadScene`, `StartInitAllObjs` and `AffScene`, with shadows off and without the hero.
For LBA1, `scripts/people1.py` runs `RELENT.EXE` itself in an emulator, on 734 screens with all 968 of them; four screens differ, and
are named there with the reason, which each time is how the game cuts off a screen. `verify.sh` does every fifth LBA1 room, and all with
`PEOPLE_EVERY=1`. Each room is drawn at the start, 700 ms later and at the start again before it is compared, so drawing only
what changed gives the same picture, and nothing changes outside the areas that are said to. How they look later on is only checked by
the models' own check, not in a room.

**People on their tracks.** Everybody in a room follows their track by themselves for a minute of the game, a step every 40 ms, from
its start and from each label in it. In LBA2 that is 9,498 walks, by lba2cc's own `DoDir`, `DoTrack` and `DoAnim`
(`cpp/walks.cpp`); in LBA1 4,700, by those of `RELENT.EXE` in an emulator (`scripts/walks1.py`, `cpp/walks1.c`; every fifteenth room, all
with `WALKS_EVERY=1` in about a minute). At every step all is the same: where they are, how they are turned, their pose, look and
animation, whether they fall, and which order they are at. What the check leaves out, the viewer has not either: they are alone, so
nobody is in the way or carries another, zones do nothing, and floors that carry stand still, which 32 of LBA2's walks would meet.
After four seconds of their first track, all 148 rooms of LBA2 are the same to the pixel as `AffScene` draws them with everybody where
they then are (`hqr-cpp-walks LBA2DIR pictures`), and once they are put back each room is as it was. LBA1's pictures of people under way
aren't compared, only their places and poses.
Random numbers are the same ones in all, but not the games' own. One line of lba2cc is put right first: a new animation with more groups than the last one read
its own from the wrong place (`ANIM.CPP`; the original `ANIM.ASM` has it right).

**Lives.** Everybody in each of LBA2's 148 rooms lives there for a minute of the game, 1,500 rounds, in `living.blood` and by lba2cc's own
`DoDir`, `DoTrack`, `DoAnim`, `CheckZoneSce` and `DoLife` (`cpp/lives.cpp`), with everybody in each other's way. It is done without
Twinsen; with him where one comes in, before two of the others and in the middle of each place that scripts ask about; and four times with
the story's and the scene's notes, keys and money at random: 1,987 minutes. He stands still, and asks for the action every two seconds.
After every round all is the same: where everybody is, how they are turned, their pose, look, animation, life points and flags, who or what
they touch, who carries them, their zone, where both scripts are, which orders ran, every answer, what was said, all notes, and the random
numbers. `verify.sh` does every third room, and all with `LIVES_EVERY=1` in about 20 s. Broken on purpose, each of five small changes
to distances, carrying, touching and conditions was found.
Both sides leave out the same: hits, wagons that roll, what animations do by themselves, rooms rebuilt, and the orders listed in
[viewer.md](viewer.md). So nothing says that these would come out right. 19 of the kinds of orders in those rooms never came up, so they are only read from the source: 39, 40, 62, 66, 67, 71, 78, 82, 98, 99, 100, 110, 126, 129,
134, 139, 144, 151 and 154 of `LIFE2` in `script.blood`; nor did the questions 6 and 26, for somebody else's look and the choice, or "in sight" for anybody but Twinsen. Scene 188 names point 255,
which isn't there; the game takes what lies behind the last one, and here the order isn't run.

LBA1's 120 rooms are done the same way, 1,612 minutes, by the same parts of `RELENT.EXE` in an emulator (`scripts/lives1.py`, `cpp/lives1.c`; every 22nd
room, all with `LIVES1_EVERY=1` in about five minutes). What isn't run is taken out of the scripts there first. Beside what is left out for LBA2,
the check has no random numbers at a death or in water, and no zones that do more than ask or tell.
Never reached there: the orders 11, 39, 40, 59, 62, 67, 74, 75 and 95 of `LIFE1`, and the questions 19 and 26.
Of five small changes to zones, directions, carrying and running into each other, every one changes a minute there, but the 22nd rooms alone show only three.

**The end credits.** Every step of both shows is the same picture, pixel for pixel: LBA2's 2,840 as lba2cc's own `GamePlayCredits` draws them (`cpp/end_credits.cpp`), and
LBA1's 3,766 as `RELENT.EXE` does in an emulator, by its own scripts, movement, camera, texts and `AffScene` (`scripts/credits1.py`, `cpp/credits1.c`). That needed three things of the
game that rooms don't show: how it cuts shapes at the edges of the screen, that whatever is left of the screen or above it counts as one pixel outside, and glass in front of somebody else. A step is
40 ms, one round of the game here; there it depends on how fast the machine is. That the music starts again and leads the picture is tested with a made-up speaker (`viewer/tab_credits_tests.blood`).

**Lives outdoors.** The same for LBA2's 74 scenes outdoors, on their land, with `DoAnimExt`, `ReajustPosExt` and the rest of the land's code (`cpp/lives.cpp` built with
`OUTDOORS_MAIN`): 930 minutes, without Twinsen, with him and with the notes at random, and all is the same after every round. `verify.sh` does every third scene, `LIVES_EVERY=1` all.
He stands where he is put, so how he himself walks, drives or slides outdoors is in neither. Extras thrown or found are left out on both sides, as in rooms.
Orders that are in those lives but never came up: 22, 39, 40, 64, 66, 79, 88, 89, 96, 110, 111, 126, 129, 134, 149 and 153 of `LIFE2`; and the question 26.
Broken on purpose in nine places, five were found: standing on somebody, keeping out of each other, somebody just below, blocks that carry, and the note of the wide format.
Not found, so only read from the source: pushing a thing, the land rising over whoever carries one, no ground code while carried, and when a block no longer carries.
For somebody dead `LM_SET_DIR_OBJ` of lba2cc (`GERELIFE.CPP`) reads one byte too few, and runs whom to follow as an order. It came up only where Twinsen isn't there; here nothing is run.

With `--lives`, `scripts/page_test.mjs` listens to scene 92 of an island, looks that nobody else speaks, and puts Twinsen in a room of the page, drags, turns and takes him away, and looks that all wait while somebody speaks and that no voice begins unasked. The whole test puts him on an island as well, by a click and where one comes in, turns, drags and takes him away, on every island that has scenes.
In Node, 148 rooms of LBA2 with him in them take 1.1 ms a frame at 1024 by 710 in the middle one and 4.0 in the fullest, where one frame in twenty takes over 10 ms. Opening one takes 13 ms, 40 at most.
LBA1's 120 take 1.1 ms in the middle one and 2.6 in the fullest, and 22 to open, 56 at most; at 1728 by 1080 1.9, 3.6, 29 and 86.

`scripts/page_test.mjs` goes through the ways out of 20 rooms of each game in the page's program and back with Escape.
It opens the scripts of four people in each and looks whether drawing only what changes as they walk gives what drawing everything gives.
In Node, a step of a room with everybody walking takes about 3 ms at 1024 by 710 and 10 ms in the fullest. In a window of
1728 by 1080 that is 5 and 14 ms. Opening one takes about 20 ms, 39 at most, and in the larger window 59.

`hurt-scenes` damages every scene 100 times; each copy has to be read or refused.

**The campaign.** `scripts/campaign.py` asks the MCP server for each of the 96 steps and the 32 beside the story, and the 101 films and things that come with them (`gains.blood`), which are where the table says in all three copies: its order is in the files, and everything that the order asks of the story has come about by orders that run before it, with nothing guessed.
Then it lets the scene live by that story for 100 rounds: of the 54 people that steps are about, at least 43 are there to be seen. The others only come once Twinsen is near, are nothing but a script, or are left by somebody who has to be beaten first.
This found a step that hung on an order which never runs. What no step asks for isn't checked.

**The story.** `plot.blood` says what each order that changes the story, or goes to another scene, has to be preceded by. `hqr-blood plots DIR 1000` checks that by a second way through the scripts (`dice.blood`):
every scene goes on 1,000 times for 40 rounds from a story at random, and dice answer whatever isn't about the story. Each time such an order ran it had been foreseen, and all that it is
said to need had been so in that visit: 4.6 million times in both games and LBA2's demo. 1,669 of the 1,798 orders foreseen in the two games came up; the others may be impossible, or only rare.
It found one mistake on the way: a counter to which three people each add 1. Of four mistakes made on purpose it found one, a case of a switch read the wrong way. It didn't notice a kind of order that both sides pass over, nor two ways through a life that were left out. It can't say that a need is missing, and what comes before what over several scenes is only tested with small made-up ones.

**Scripts.** All 76,564 orders in the tracks and 123,930 in the lives of both games' scenes are gone through one by one by the games'
own `DoTrack` and `DoLife`, compiled from lba2cc and lba1-classic (`cpp/scripts.cpp`, `cpp/scripts1.c`, `cpp/walk.h`). For each, where
the game reads the next one is the same as in `script.blood`, whichever way a question is answered, and so is which script it starts
elsewhere and where. What an order waits for is made to happen, and what it does to models and pictures is left out. So the lengths of all orders,
the jumps and the last byte of every script are the game's; that a value means what the words say (`telling.blood`) was read in
the source, not run. Which text an order says is compared too, for all 1,697 in LBA1 and 2,535 in LBA2. `hqr-blood lines` then looks up the voice of
each: its words are those the script shows, for all but one text of LBA1, "¥", and five orders of LBA2 whose text is empty, which have no voice.
`page_test.mjs --lines` goes from 12 voices of each game, in LBA2 some of them outdoors, to the script that has them said, plays them there, and looks that the sound is the same and that
Escape leads back; by hand it was done for all that are said in a room. `hurt-scripts` damages every scene's scripts 100 times.

Three things came up. LBA2 keeps one place for what a switch asked, and in scenes 197 and 200 a switch stands inside the
first case of another. All six cases of the outer one after it are then compared with two bytes where one was written, so
none of them is ever true. Scenes 43 and 60 ask the same with that case last, and work. LBA1 jumps to -1 to stop a script. And LBA1's order to write on the screen skips its own number only
while there is room for a line, so on a full screen the script would go on in the middle of it.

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
