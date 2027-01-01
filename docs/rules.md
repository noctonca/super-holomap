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

## Clovers

| | LBA1 | LBA2 |
|---|---|---|
| Twinsen starts with | 2 clovers, 2 boxes | 1 clover, 2 boxes |
| Most boxes | 10 | 10 |

`scripts/fights.py` compares the strengths and the first clovers with the games' sources and files.
