# For AI agents

`super-holomap-mcp DIR...` answers questions about the files of both games over the
[Model Context Protocol](https://modelcontextprotocol.io), on its standard input and output. Each folder holds a game, or folders with games.
It only reads, opens no network connection, and opens no file but the games' own.

| Tool | Answers |
|---|---|
| `games` | which games there are, and how many sprites, rooms, models, sounds and so on each has |
| `scene` | one scene: its room or island, music, everybody in it with their model, animation or sprite, the zones and where ways out lead, the points |
| `script` | what somebody's life or track script does, a line for each order, with its byte and its number in the engine |
| `search` | words in all scripts of a game, with what is said in them |
| `uses` | every scene with a character, model, animation, sprite, piece of music, noise or room, the ways to a scene, or the uses of an order or condition |
| `picture` | a PNG of anything in a set, or of a scene's room with everybody in it |
| `archive` | the entries of an HQR file, or the bytes of one |

A scene's number is the engine's: `cube N` in the console of [lba2cc](https://github.com/LBALab/lba2-classic-community). Everything is as
the files have it before a script has run; this isn't a running game.

`scripts/try_mcp.py` asks it things from a terminal:

```sh
scripts/try_mcp.py build/super-holomap-mcp PATH/TO/YOUR/GAMES scene '{"game":2,"scene":0}' search '{"game":1,"words":"horn"}'
```

Where every order of both games' scripts is (200,494 of them) has been compared with lba2cc's `scene_disasm.py`: all the same.
