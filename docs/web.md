# The web page

`build/page` is the same viewer in WebAssembly, 2.2 MB and 800 KB on the way, for any plain web server. Choose or drop the folder
of your games: the page reads the files on your computer and sends nothing anywhere. Building it needs
LLVM's `wasm-ld`, which emscripten brings along; without it `scripts/build.sh` leaves the page out.

Blood's toolkit asks a "window" for everything it does, and here the window is `web/page/core.js`: it takes
the frames, `viewer.js` draws them on a canvas, and `web/web.blood` hands the program its files, clock and
sounds. The program is entered once and never returns. The page keeps the function it is given and calls
that for each frame. Of voices only the first language is read. If they are on the CD's image, `web/page/disc.js`
reads its folders and then those files alone. In a window under 1024 by 710 points
everything is drawn smaller. Rooms have no names there, as the list they come from has no licence.

## Your games

A folder can have several copies of a game. The best of each opens, and the button **Games**, or O, goes back to the page with the list of all, where one chooses
another, adds a folder or removes one. A folder that is added brings its games and leaves the other game as it is. Going back to what was open is at once; anything
else starts the program anew, so what was open in it is closed.

With the tick, what opens is also copied into the browser's own database (`web/page/shelf.js`, IndexedDB), and the next visit opens by itself what was open last.
It is off unless something is kept, as both games with their films are 1.2 GB. A copy only counts once all of it is written. If there isn't room for
everything, the films and music are left out, and the list says so. The browser is asked not to throw it away when it runs out of room; some do as they like.
Private windows keep nothing, and Safari's refuse it outright, which the list says too. Nothing is sent anywhere.

`node scripts/keep_test.mjs LBA2 LBA1 OTHER_LBA2` goes through all of this in Firefox, with what is there after the page is loaded again. That Chrome and Safari's
engine open what they kept was tried by hand, as the window of `scripts/safari.swift` is a private one.

## The films

What reads the films is a program of its own, `films.wasm` (`reelpage/`, 280 KB and 100 KB on the way): the Mac program's
player, C library and all. The page fetches it only when there are files that can have films in them: `LBA.DOT` and the
like, `VIDEO.HQR` or a folder `FLA`. They are never read whole: only the lists, for a still the first 4 MB of a film, and
all of the one that is opened. That runs on a thread of its own, as only there can a part of a file be read at once
(`FileReaderSync`), and the viewer never waits for it. It asks for a film, its sound or the picture for a moment, and has it
some frames later; `web/page/films.js` is both sides of that. The sound never enters the viewer's own program: it
is a WAV that the browser plays, and the picture follows it. Where the browser refuses to play it, the film goes on silent.

Measured on an M-series Mac in Firefox without a window, at 1024 by 710 points on a double-density screen: 55 to 60 frames a second while a
film plays, opens or goes back, with now and then one of 33 to 50 ms. The longest film, 76 MB, opens in about half a second, and
the band says so. Reading the films takes 158 MB of memory at most then, which stays taken until the page is closed. The page
itself opens as fast as without films, 0.3 s.

`films.wasm` has libsmacker in it, under the LGPL 2.1, and its text is beside the page as `LIBSMACKER-LICENSE.txt`. To use
a changed one, change `smacker/libsmacker/` and run `scripts/page.sh`: everything it is made of is in this repository.

## The music

`tunes.wasm` (`tunepage/`, 421 KB and 154 KB on the way) reads the music, on another thread of its own. It is apart from `films.wasm` so that neither
waits for the other, and a folder without films needn't load libsmacker; what both share is in `desk/` and `web/page/desk.js`. The page fetches it only
when there are files that can have music in them: LBA1's image `LBA.DOT`, whose tracks its cue sheet `LBA.DAT` lists, and `MIDI_SB.HQR` with `SAMPLE.OPL`, and for LBA2 `LBA2.GOG`, `LBA2.OGG`
or the folder `Music`. CD tracks and WAV files are read in pieces, and an Ogg Vorbis file, at most a few MB, whole. The thread makes the waves too, so of
those only 4,096 numbers a piece come to the viewer.

It has a translation of Nuked OPL3 in it, under the LGPL 2.1, whose text is beside the page as `OPL3-LICENSE.txt`; it is all in `opl3.blood`.

The sound comes to the viewer up to a second ahead, and from there goes to the browser (`flows` in `web/page/tunes.js`): each bit is a buffer, started by
the clock of an `AudioContext` right where the one before ends. The context runs at the piece's own rate, so every bit starts on a sample and there is no
seam. Pause stops that clock, and the wave and the pitches go by it, less what the browser says it is late. That needs no thread for the sound, no file
made up for the browser, and nothing special of the server, as an `AudioWorklet` with shared memory would. A page that isn't in front gets no frames:
there the music should stop after what it has, under a second, and go on when it is back, which wasn't tried. If the browser lets nothing be heard, the piece
goes on silent.

Firefox lets a thread's messages to itself go before those of the page, for as long as there are any. A piece then opened only when all waves were
there, so the threads now wait by the clock at every fourth turn, films too.

Measured as above: 60 frames a second while a piece plays, the longest 18 ms. In Node the slowest piece opens in 27 ms, and reading takes at most 7 MB of memory.

## How it is checked

`scripts/page_test.mjs` runs the page's program in Node and compares an open globe, island, room, model, object and
screen of each game with the desktop viewer, to the pixel, and goes to places from the holomap and back. It
reads films in Node from the real files, in pieces, and compares the sheet's stills and an open film with the desktop viewer, and every fifth change on the screen of
all of LBA1's films and two of LBA2's, with all of their sound, with what the desktop's `reel play` gives. `verify.sh` includes it.

With `--lines` it goes from voices to the scripts that have them said, plays them there and comes back, with a made-up speaker.

With `--music`, a part of its own there, it reads six pieces from start to end and after jumps, one of each way they are kept, and compares each sample with
the desktop's, and all the waves, to the pixel. Then it plays one of each game through the page with a made-up `AudioContext`: what that is told to play is the
desktop's samples without a gap, from the start, after a jump, and back from a room; and once more LBA1 without its CD, where all is MIDI. `M` is tried in a room with a CD piece, one with MIDI and one with nothing. The bars of the pitches aren't compared. `scripts/browser_music.mjs`, by
hand, puts a recorder before the browser's real speaker in Firefox: what came out was the desktop's samples, for a CD track, for Ogg Vorbis files at both rates and for MIDI at the chip's own 49,716 a second, some seconds of each.

`scripts/pace.mjs GAME PAGE [PAGE]` takes the page's program in Node through a globe, a flight, a room, a turning model and two sheets, and
says how long its frames take. Given two built pages it lets them take turns, and compares every picture they upload and all they place, to the byte:
so a change that should only be faster is known to draw the same.

`scripts/browsers.mjs OUT_DIR GAME GAME_DIR` takes the real page through a tour in Firefox, Chrome and the engine of the Mac's Safari, all at the
same time and without anybody hearing it: the globe, an island, somebody there, a room, a film and a piece of music. Each step has to change the
picture, the sound has to go on as the clock does, and nothing may go wrong in the page. It passes in all three for both games, at the screen's own 60
frames a second or more. Safari's engine runs in a small window of our own (`scripts/safari.swift`), behind all others, so what Safari adds around
it isn't tried; there and in Chrome the whole folder is chosen as a user does. Full screen is tried in Chrome only. `scripts/browser_test.mjs`
does the same with keys of your own in one of them, and saves what it shows.

The page reads the toolkit's own memory to draw, by offsets, codes and units that a new version may change without a word: in
0.0.26 the size of text went from sixteenths of a point to 64ths, and all of it was drawn four times too large. So all of them are in
`web/page/toolkit.js`, which is made from the toolkit itself, and `blood test viewer.toolkit` fails when the two differ. It then
writes what the file should be to `build/toolkit.js`: see what changed, change `core.js` and `viewer.js` for it, and copy it over.
What a number means can still change without it.

Two things in Blood got in the way, in 0.0.25 and still in 0.0.28. Its wasm build refers to a callback of the toolkit's waiting poll
as data where it is a function, and `wasm-ld` crashes on that, so the page hands over events by another way.
And it has no flag to export the table of functions, so `scripts/wasm-ld.sh` adds it.

## Publishing it

`scripts/publish.sh` builds the page and pushes it to the `gh-pages` branch, which GitHub serves. The branch holds
only the built page, one commit each time. Building it in GitHub's own CI would need Blood and LLVM there.

`scripts/film.mjs OUT.gif GAMES_DIR` makes the README's GIF: it plays a list of scenes on the real page, at a
clock of its own, so every picture is on time however long it takes to draw. It needs Firefox and ffmpeg.
