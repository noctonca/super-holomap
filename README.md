# Super Holomap

Look through everything in **Little Big Adventure 1 and 2**, from your own copy of the games: fly over the
islands, open up the rooms, watch the characters move, and play the sounds, voices and music. Coding agents can
[ask it about the games' files](#for-ai-agents) too.

![The holomap and an island's plan, Citadel Island from the air, Twinsen's house and out by a door, people walking in Esmer Base, what a clerk is told to say, the films, and LBA1's holomap and somebody on their way](docs/super-holomap.gif)

**[Open it in your browser](https://noctonca.github.io/super-holomap/)** and choose your game's folder, the one with
`RESS.HQR` in it or one above it. Your files stay on your computer: the page reads them there and sends nothing.
With a tick it keeps them in the browser for the next time, and **Games** adds the other game or another copy. It
runs in Firefox, Chrome and Safari. There are also programs [to download](#downloading-it) for macOS and Windows, or you can [build it](#building-it).

No game files are included. You need either game, or both; the GOG releases and the demos of both work. The programs also read
a CD's image (`.bin`, `.iso` or `.img`) as it is.

## What is in it

| | LBA1 | LBA2 |
|---|---|---|
| **Holomap** | the globe, to go to a room from | the globes and the islands' plans, to go to a place from |
| **Islands** | as rooms | 14, with their people and water moving |
| **Rooms** | 120 | 148 |
| **Models** | 132, with their animations | 469, with their animations |
| **Objects** | 28, from the inventory | 99, the inventory and more |
| **Sprites and bricks** | all | all, and the animated ones |
| **Films** | 23, with their sound | 34, with their sound |
| **End credits** | the whole show, with its music | the whole show, with its music |
| **Full-screen pictures** | 9 | 39 |
| **Sounds** | 230 | 607 |
| **Voices** | with the words they say | with the words they say |
| **Music** | 33 pieces: the CD's 9, and MIDI as a Sound Blaster plays it | 25 pieces |

The holomap, islands, rooms and models are drawn as the games draw them, to the pixel, and
[checked against the games' own code](docs/checks.md). An open room has its people and
things in it, who live there by their scripts, and its ways out lead on to the next. The islands have the people of all their outdoor scenes, who live there too.

## Keys

| | |
|---|---|
| **Tab** | The other game |
| **1** to **7** | The holomap, islands, models, rooms, films and so on; again for the next kind of models, pictures or sounds |
| **Arrows**, **Page Up**, **Page Down** | Choose |
| **Enter**, **Escape** | Open, and go back |
| **,** and **.** | With something open, the one before and the next |
| **/** | From anywhere, search both games: people, places, things, films, music, the story and what is said. **Escape** comes back to what was found |
| **O** | Add the other game, or open another copy of one |
| **P** | Play or stop; over an island, circle; in a room, let people live or put them back |
| **W** | In a room or over an island, put Twinsen there or take him away; **Q** and **E** turn him, **A** is the action key |
| **Left**, **Right**, **Space** | In a film or a piece of music, 5 seconds back or on, and pause |
| **Left**, **Right** | On the holomap, the next place; **Enter** goes there, **Page Down** to another of LBA2's planets or islands |
| **R** | Turn an open model; from a piece of music or a voice, go to a room or island where it is heard; from a line of the story, to where it is changed |
| **H**, **M** | Over an island, show what the story hides, and hide the map |
| **C** | Over an island, keep what the game leaves out close to the eye, and see whoever you follow through walls and trees |
| **M** | In a room, go to its music |
| **G** | From anywhere, open the story guide: read what happens in the campaign, chapter by chapter, see its way over the globe, the films it shows and the things Twinsen gets, and go there with the world as it is by then |
| **I** | On the holomap, read about the chosen place: what happens there, who is there, what is hidden, its music and its ways out |
| **Y** | In a room or over an island, set how far the story is: the chapter, what Twinsen has, and whatever else people there ask about |
| **B** | Light or dark behind sprites and bricks |
| **F** | Full screen |

In something open, drag or use the arrow keys to move, turn or fly, and **+** and **-** to zoom. Page Up and Page
Down take a room apart by its layers, go through a model's animations, or rise and sink over an island. **[** and
**]** cut a room open from the front. In a room, **D** marks a way out and
Enter goes through it, or click it. Click somebody, or press **S**, to read their scripts in words and start their tracks. What they say there can be clicked to hear it, and **V** plays the next line. **T** takes the people out, and **H** adds those the game hides. All but the doors and **H** is the same over an island.
The keys named in the band below can be clicked too, so the mouse does most things. Only by key are, among others, cutting a room open, **H** and **C**.
[More about each](docs/viewer.md).

## For AI agents

Super Holomap is also a server for the [Model Context Protocol](https://modelcontextprotocol.io), so an agent working on the games or their
engines can look things up instead of writing a script for each question. For example:

- Which scenes show a text over a full-screen picture, and what does it say?
- What must have happened before this order in somebody's script runs, and who starts that part?
- Who is in this scene in chapter 4, and what do they say?
- What has to happen from the start of the game until this note is set, and what waits for it?
- Where does this way out lead, and what does this camera look at?

It answers with the engine's own names and the numbers in the files, for both games and for each copy that you have. On a Mac with Apple silicon it keeps
itself up to date from the releases. [How to set it up, and what it can tell](docs/mcp.md).

## Downloading it

The [releases](https://github.com/noctonca/super-holomap/releases) have:

- `Super-Holomap-macos-arm64.zip`: the viewer, and the [server for AI agents](docs/mcp.md), for Macs with Apple silicon and macOS 15 or newer.
- `Super-Holomap-windows-x86_64.zip`: the viewer, the same server, and the unpacker for the games' archives, for 64-bit Windows 10 or 11. The processor
  must have AVX2, as most have since 2013 to 2015. It has been run on one PC, with Windows 11, both games and an NVIDIA card.
- `SHA256SUMS`: their checksums. `shasum -a 256 FILE` on a Mac, or `Get-FileHash FILE` in PowerShell, must give the same.

GitHub builds them from this repository. Neither is signed by Apple or Microsoft, which costs money, so neither company has looked at
them and your system says so the first time:

- **macOS** says that it can't check "Super Holomap" for malware. Choose **Done**, open **System Settings**, **Privacy & Security**,
  and near the end of that page choose **Open Anyway**. Once is enough.
- **Windows** may say "Windows protected your PC". Choose **More info** and **Run anyway**.

If you would rather not, the [web page](https://noctonca.github.io/super-holomap/) needs no such step.

## Building it

It is written in [Blood](https://github.com/anomalyco/blood) 0.0.30, a young language, and began as a test of
that language's claims. The program needs macOS with Xcode, or 64-bit Windows 10 or 11 with LLVM's Clang and Visual Studio's
build tools for C++ ([more](https://github.com/anomalyco/blood/blob/v0.0.30/docs/windows-bootstrap.md#what-you-need)). From a checkout, with Blood installed:

```sh
mkdir -p build/fonts && cp viewer/fonts/ZillaSlab-Bold.ttf build/fonts/
blood build app.main -o build/viewer
build/viewer PATH/TO/YOUR/GAME    # or no folder: it asks once, and remembers; O adds another
scripts/page.sh                   # the web page, in build/page; needs LLVM's wasm-ld
```

On Windows, do this in Git's shell and build `build/viewer.exe`. The other scripts here are for a Mac.

The [server for AI agents](docs/mcp.md):

```sh
blood build agent.main -o build/super-holomap-mcp
claude mcp add super-holomap -- "$PWD/build/super-holomap-mcp" PATH/TO/YOUR/GAMES
```

There is also an unpacker for HQR, the games' archive format:

```sh
blood build hqr.main -o build/hqr-blood
build/hqr-blood list FILE
build/hqr-blood extract FILE SLOT OUT
```

`build/hqr-blood tell PATH/TO/YOUR/GAME 0` writes out the scripts of everybody in a scene, in words.

`scripts/build.sh` builds all of it and the programs it is checked against, and `scripts/verify.sh` runs the
checks. Those also need Rust, Clang, Node, both games in `../assets` (`ASSETS`), and checkouts of
[lba2-classic-community](https://github.com/LBALab/lba2-classic-community) (`LBA2CC`),
[lba1-classic](https://github.com/LBALab/lba1-classic) (`LBA1SRC`) and [flade](https://github.com/noctonca/flade)
(`FLADE`) beside this one.

- [Using the viewer](docs/viewer.md)
- [The rules of play](docs/rules.md), and what changed between the games
- [How it was checked, and how fast it is](docs/checks.md)
- [How the web page works](docs/web.md)
- [The server for AI agents](docs/mcp.md)
- [Who it is for, and what they said](docs/people.md)
- [How its parts are put together, and why](docs/ux.md)
- [What GitHub builds, and how releases are made](docs/ci.md)
- [How it keeps up with lba2cc and Blood](docs/weekly.md)

## Licence and thanks

[GPL-2.0](LICENSE). To be exact to the pixel, the drawing code (`model.blood`, `fill.blood`, `chop.blood`,
`old.blood`, `oldfill.blood`) closely follows the games' own, which has been released under the GPL-2.0, and
[LBA2 Classic Community](https://github.com/LBALab/lba2-classic-community), which looks after it. The programs in
`cpp/` include files of lba2cc, lba1-classic and flade from checkouts when they are built; none are copied here.

Under licences of their own: `rust/src/lz.rs`, from opar (MIT or Apache-2.0, texts in `rust/`), and Zilla Slab in
`viewer/fonts/` (SIL Open Font License), and libsmacker in `smacker/libsmacker/` (LGPL 2.1 or later), which reads LBA2's films
and is in the programs for macOS and Windows and in the web page: pass `smacker/libsmacker/COPYING.txt` on with them.
`opl3.blood`, the sound chip that LBA1's MIDI music is played on, is a translation of [Nuked OPL3](https://github.com/nukeykt/Nuked-OPL3)
by Nuke.YKT (LGPL 2.1 or later). It is in all of them too, so pass `cpp/opl3/LICENSE` on as well. The original beside that text is only for the checks.

Little Big Adventure was made by Adeline Software. This is a fan project, not connected with the games' owners. The
pictures in the GIF are the games' own.
