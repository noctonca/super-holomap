# The rules of play, and what changed between the games

What the numbers in the files are for, as the engines have them. In the viewer a person's panel says what hurts them, and agents get
all of this from the [server](mcp.md)'s `rules`.

## Fighting

| | LBA1 | LBA2 |
|---|---|---|
| A hit gets through | if its force is at least the armour | if its force is more than the armour |
| It then takes | its whole force | its force less the armour |
| Nothing hurts | armour 51, as no weapon is that strong | armour 51 and more, or the flag `NO_CHOC` |
| Armour in the game | stays as it is | scripts can change it |

So in LBA1 armour is a gate: once the fists are strong enough, they do all they can. In LBA2 each step in magic counts twice,
as it gets through and has more left over.

How hard each weapon hits, at magic level 0, 1, 2, 3 and 4:

| | LBA1 | LBA2 |
|---|---|---|
| Fists and kicks | 2, 3, 4, 6, 8 | 5, 8, 18, 28, 38 |
| Magic Ball | 4, 4, 6, 8, 10 | 10, 10, 20, 30, 40 |
| Sword | Magic Saber: 20 | Emperor's Sword: 35 |
| Darts | | 8 |
| Blowpipe, then Blowtron | | 15, then 23 |
| Laser pistol | | 30 |

With LBA2's jetpack or protopack the blowpipe has 10. Its Meca-Penguin takes three times what the ball would. What the glove sends back isn't in the table.

## Life, magic and what is found

| | LBA1 | LBA2 |
|---|---|---|
| Full life | 50 | 255 |
| A heart gives | 1 | 5 |
| A flask of magic gives | 2, of 20 for each magic level | the same |
| Which bonus comes, of several kinds | drawn at random | what Twinsen has least of |
| A heart or flask he has no room for | is taken all the same | bounces off, and stays |
| Money | 999 kashes at most | 999 kashes and 999 zlitos |
| A fall of 8 bricks | costs 1 | costs 5 |
| A fall of 16 bricks | kills | kills |

The numbers are larger in LBA2, but a heart or a fall is the same share of the bar in both, about a fiftieth. What really changed is that LBA2 looks
after you: it gives what you are short of, and wastes nothing. In both a bonus lies there for 20 seconds, but a key for good, and keys are gone
on leaving the scene.

Who carries something has it in their panel. In a room, point at a place where something is hidden, and the band says what: there are 300 or so
in LBA1, and about 480 in LBA2. Outdoors on the islands only the server tells them.

## Clovers

| | LBA1 | LBA2 |
|---|---|---|
| Twinsen starts with | 2 clovers, 2 boxes | 1 clover, 2 boxes |
| Most boxes | 10 | 10 |
| One more than there are boxes | is lost | fills life and magic |
| When he dies, a clover puts him | at the start of the scene | where he was, or the last safe place |
| With none left | on from a scene that the files name, with half of everything | the game is over |

## The four behaviours

| | The action key | The Magic Ball leaves at |
|---|---|---|
| Normal | talks, searches, pulls levers | 10.5 degrees |
| Sporty | jumps | 7 |
| Aggressive | hits | 3.5 |
| Discreet | hides | 50, in a high arc |

- The ball flies the same in both games. It is fastest in Aggressive and heaviest in Discreet.
- In LBA1 running into a wall in Sporty costs 1 life point. In LBA2 it costs nothing, and how he jumps depends on the foot he is on.
- Somebody who watches for Twinsen with the scripts' "cone of view" notices him behind their back too, in both games. Only in Discreet do they have to face him, within 45 degrees
  to either side.

`scripts/fights.py` compares the strengths, the first clovers, hearts, falls and the ball's flight with the games' sources and files. The rest was read in the sources.
