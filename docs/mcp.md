# For AI agents

`super-holomap-mcp DIR...` answers questions about the files of both games over the
[Model Context Protocol](https://modelcontextprotocol.io), on its standard input and output. Each folder holds a game, a CD's image (`.bin`, `.iso`, `.img`), or folders with those.
It only reads, opens no network connection, and opens no file but the games' own.

| Tool | Answers |
|---|---|
| `games` | which games there are, and how many sprites, rooms, models, sounds and so on each has |
| `scene` | one scene: its room, or its island and square with the other scenes there, music, everybody in it with what they are called here, their model, animation or sprite, life points and flags with what the engine does by them, what kind of thing each is, the zones with where ways out lead and what cameras show, the points |
| `script` | somebody's life or track script, a line for each order: its byte, the engine's names (`LM_IF LF_VAR_GAME(13 FLAG_TICKET_FERRY) == 0`), and plain words; or one order of it, with every condition it is under and what starts its part. Orders with nothing to say, such as the end of a part, are named below with their bytes |
| `story` | which chapter and `VAR_GAME` values a scene depends on: what its lives ask, who asks, and the values where an answer changes; and who is there after 100 rounds, about 4 seconds, with all at 0 and with values of your choice, as what, where, what was said, which notes were changed, and the line for lba2cc's console. Touching, the action key, choices and fights aren't played |
| `plot` | how the story hangs together over all scenes: who changes a note or the chapter, what every way to that order asks for, what can only happen after it, and which scenes ask for which values; one way from the start of the game to a value, order by order; for a scene what it changes and where what it needs comes from; or all notes by how much has to come before |
| `campaign` | the story from beginning to end in short steps, chapter by chapter, in this project's own words, each with the scene and the order of a script that runs then, and the films that it shows and the things that Twinsen gets, with their orders; then the paths beside it, which the story doesn't need, each with its name; one chapter, those up to one, or the steps in a scene; with `step` the chapter and every variable as they are just before one, to set up a saved game or a test there. It gives the whole plot away |
| `search` | words in all scripts of a game: the engine's names, the plain words, and what is said and in which kind of box, or that there is no such text; who is called so; in one scene if asked |
| `uses` | every scene with a character, model, animation, sprite, armour, kind of movement, piece of music, noise, room or kind of zone, the ways to a scene, or the uses of an order, a condition, a film, a text or a variable; in one scene if asked |
| `count` | totals over all scenes, indoors and outdoors apart: how often each order, condition, variable, sprite, kind of zone or camera and so on is there, or one of them and in which scenes |
| `compare` | what differs between two releases of a game: which entries of its HQR files, or the lines of a scene and its scripts |
| `films` | every film with its entry, size, frames and frame time |
| `credits` | who made the game: titles, roles and names of its end credits, where they are kept, and a PNG of the show at any second |
| `picture` | a PNG of anything in a set, or of a scene's room with everybody in it |
| `rules` | how a fight is reckoned, what hearts, magic, money, keys and clovers do, what Twinsen's behaviours change, and where LBA1 and LBA2 differ; for a scene what hurts everybody in it as it starts; for somebody from which magic level, and in how many hits |
| `scenery` | the trees, buildings, fences, lamps and other things that stand on LBA2's islands, by kind and name: how many, or where each one is, in which scene, and which variable of the story shows or hides it |
| `items` | what Twinsen can carry: weapon, spell, tool, key item and so on, what the engine does when it is chosen, and the scenes whose scripts wait for its use, ask whether he has it or let him find it |
| `archive` | the entries of an HQR file, or the bytes of one |

Releases of a game differ, so each answer starts with the copy that it was read from. `games` lists the copies, and `copy` chooses one; without it that is
the one with the most files. Names in capitals, numbers and bytes are the engine's and the files'. The plain words are this project's reading of them.
A list of more than 200 lines is cut, and says how to get the rest. `scene` and `script` come whole: the longest are about 280 lines.

A scene's number is the engine's: `cube N` in the console of [lba2cc](https://github.com/LBALab/lba2-classic-community). Everything is as
the files have it before a script has run, but for `story`, which simulates the scripts as the viewer does ([how that is checked](checks.md)); this isn't a running game. `story`, `count` and `uses` say what most of the notes are about; those words aren't the games', but read out of the scripts.

`plot` doesn't play anything either: it follows all ways through the scripts at once ([how that is checked](checks.md)). So what it says an order needs is needed, but there may be more: what Twinsen has to touch, hit,
carry or answer, doors that are closed, and what somebody else changes in between. Scenes that no way out or script leads to, such as LBA2's from 193 on, don't count for what can come before what.

The games have no kinds of things: on LBA2's islands there are 2,493 of them with nothing but the number of a model, and nothing tells a tree from a house. 197 of them have the number of a variable that they come or go with, and `uses` has those too. So what `scene` and
`scenery` call a thing, and its kind, are this project's words too, and what isn't clear has none. What the engine knows stands beside that: who is cut off at a frame, as doors are, who
carries others, and who can be pushed. What sort of object `items` says one is comes from the engines' source ([how that is checked](checks.md)).

`scripts/try_mcp.py` asks it things from a terminal:

```sh
scripts/try_mcp.py build/super-holomap-mcp PATH/TO/YOUR/GAMES scene '{"game":2,"scene":0}' search '{"game":1,"words":"horn"}'
```

Where every order of both games' scripts is (200,494 of them) has been compared with lba2cc's `scene_disasm.py`: all the same. The engine's
names are in `agent/names.blood`, which `scripts/engine_names.py` writes from the sources of both games.

## Staying up to date

The server is in the [releases](https://github.com/noctonca/super-holomap/releases) too. On a Mac with Apple silicon `scripts/holomap-mcp` runs the newest
one: it downloads it the first time, then looks for a newer one once a day, which the next start runs. It takes only files that GitHub's proof says were
built from this repository's `main`. It needs GitHub's program `gh`, signed in.

```sh
cp scripts/holomap-mcp ~/.local/bin/
claude mcp add --scope user holomap -- ~/.local/bin/holomap-mcp PATH/TO/YOUR/GAMES
holomap-mcp --update    # look now
```

The releases are in `~/.local/share/super-holomap`, and what the last look found is in `update.log` there.

What agents want from it, and what those who tried it said, is in [people.md](people.md).
