# The web page

`build/page` is the same viewer in WebAssembly, 1.9 MB and 690 KB on the way, for any plain web server. Choose or drop the folder
of your games: the page reads the files on your computer and sends nothing anywhere. Building it needs
LLVM's `wasm-ld`, which emscripten brings along; without it `scripts/build.sh` leaves the page out.

Blood's toolkit asks a "window" for everything it does, and here the window is `web/page/core.js`: it takes
the frames, `viewer.js` draws them on a canvas, and `web/web.blood` hands the program its files, clock and
sounds. The program is entered once and never returns. The page keeps the function it is given and calls
that for each frame. Of voices only the first language is read. In a window under 1024 by 710 points
everything is drawn smaller. Rooms have no names there, as the list they come from has no licence.

## The films

What reads the films is a program of its own, `films.wasm` (`reelpage/`, 280 KB and 100 KB on the way): the Mac program's
player, C library and all. The page fetches it only when there are files that can have films in them: `LBA.DOT` and the
like, `VIDEO.HQR` or a folder `FLA`. They are never read whole: only the lists, for a still the first 4 MB of a film, and
all of the one that is opened. That runs on a thread of its own, as only there can a part of a file be read at once
(`FileReaderSync`), and the viewer never waits for it. It asks for a film, its sound or the picture for a moment, and has it
some frames later; `web/page/films.js` is both sides of that. The sound never enters the viewer's own program: it
is a WAV that the browser plays, and the picture follows it. Where the browser refuses to play it, the film goes on silent.

Measured on an M-series Mac in Firefox without a window, at 1024 by 710 points on a double-density screen: 59 or 60 frames a second while a
film plays, opens or goes back, with now and then one of 33 to 50 ms. The longest film, 76 MB, opens in about half a second, and
the band says so. Reading the films takes 158 MB of memory at most then, which stays taken until the page is closed. The page
itself opens as fast as without films, 0.3 s.

`films.wasm` has libsmacker in it, under the LGPL 2.1, and its text is beside the page as `LIBSMACKER-LICENSE.txt`. To use
a changed one, change `smacker/libsmacker/` and run `scripts/page.sh`: everything it is made of is in this repository.

## How it is checked

`scripts/page_test.mjs` runs the page's program in Node and compares an open globe, island, room, model, object and
screen of each game with the desktop viewer, to the pixel, and goes to places from the holomap and back. It
reads films in Node from the real files, in pieces, and compares the sheet's stills and an open film with the desktop viewer, and every fifth change on the screen of
all of LBA1's films and two of LBA2's, with all of their sound, with what the desktop's `reel play` gives. `verify.sh` includes it. `scripts/browser_test.mjs` opens the real
page in Firefox without a window and saves what it shows; Firefox is the only browser it has been run in. An
island held about 56 frames a second there. It plays sounds without anybody hearing them.

Two things in Blood 0.0.25 got in the way. Its wasm build refers to a callback of the toolkit's waiting poll
as data where it is a function, and `wasm-ld` crashes on that, so the page hands over events by another way.
And it has no flag to export the table of functions, so `scripts/wasm-ld.sh` adds it.

## Publishing it

`scripts/publish.sh` builds the page and pushes it to the `gh-pages` branch, which GitHub serves. The branch holds
only the built page, one commit each time. Building it in GitHub's own CI would need Blood and LLVM there.

`scripts/film.mjs OUT.gif GAMES_DIR` makes the README's GIF: it plays a list of scenes on the real page, at a
clock of its own, so every picture is on time however long it takes to draw. It needs Firefox and ffmpeg.
