# The web page

`build/page` is the same viewer in WebAssembly, 1.6 MB, for any plain web server. Choose or drop the folder
of your games: the page reads the files on your computer and sends nothing anywhere. Building it needs
LLVM's `wasm-ld`, which emscripten brings along; without it `scripts/build.sh` leaves the page out.

Blood's toolkit asks a "window" for everything it does, and here the window is `web/page/core.js`: it takes
the frames, `viewer.js` draws them on a canvas, and `web/web.blood` hands the program its files, clock and
sounds. The program is entered once and never returns. The page keeps the function it is given and calls
that for each frame. Of voices only the first language is read. In a window under 1024 by 710 points
everything is drawn smaller. Rooms have no names there, as the list they come from has no licence.

`scripts/page_test.mjs` runs the page's program in Node and compares an open globe, island, room, model, object and
screen of each game with the desktop viewer, to the pixel, and goes to places from the holomap and back; `verify.sh` includes it. `scripts/browser_test.mjs` opens the real
page in Firefox without a window and saves what it shows; Firefox is the only browser it has been run in. An
island held about 56 frames a second there.

Two things in Blood 0.0.25 got in the way. Its wasm build refers to a callback of the toolkit's waiting poll
as data where it is a function, and `wasm-ld` crashes on that, so the page hands over events by another way.
And it has no flag to export the table of functions, so `scripts/wasm-ld.sh` adds it.

## Publishing it

`scripts/publish.sh` builds the page and pushes it to the `gh-pages` branch, which GitHub serves. The branch holds
only the built page, one commit each time. Building it in GitHub's own CI would need Blood and LLVM there.

`scripts/film.mjs OUT.gif GAMES_DIR` makes the README's GIF: it plays a list of scenes on the real page, at a
clock of its own, so every picture is on time however long it takes to draw. It needs Firefox and ffmpeg.
