# Who it is for

Two readers of the same files. A change should help one of them and not get in the other's way. What is written here came from
using it, and gets corrected the same way.

## The fan

Played the games, perhaps long ago, and has a copy of one or both. Uses the viewer or the web page.

- **Comes for** a room, a tune, a voice or a character they remember, and stays for what they never saw.
- **Knows** names and places, not numbers: "the Citadel", never "scene 49".
- **Wants** something moving and making sound at once, the look of the games, and no manual.
- **Is let down by** an empty tab, a word from the file format without a plain one beside it, or being asked twice where the games are.
- **It works when** they show somebody else what they found.

## The agent

An AI working on an engine such as [lba2cc](https://github.com/LBALab/lba2-classic-community), usually in the middle of another task.
Uses [the server](mcp.md).

- **Comes with** one question: who uses this, which room is a good test for it, are the data wrong or is the code?
- **Knows** the engine's names and numbers, and will act on the answer without seeing the room.
- **Wants** the copy, scene and byte, so the answer can be checked; the engine's own names; and one call where a script was needed.
- **Is let down by** a list cut short without saying so, a guess that looks like a fact, or an answer so long that it crowds out the task.
- **It works when** the answer goes straight into a test, a fix or a bug report.

## Where they meet

An agent finds something odd in a room, and a fan can go and look at it. So both should call a thing by the same name, and an answer to
the agent should be enough to find the same thing in the viewer.

## Notes from use

What somebody was trying to do, what they asked, what came back and what was missing. The newest is first.

- **Three agents, December 2026.** Checked lba2cc's docs against the files, about 40 of them. They found some 35 mistakes there and three here: `uses` missed
  the tracks that a variable starts, `scene` said of endless noises that they come now and then, and two sound orders had their numbers mixed up in the plain words.
  They wrote scripts of their own for totals and for what differs between two releases, so there are `count` and `compare` now. LBA2's demo couldn't be read,
  as it has no animated sprites. Still missing: lists of the music files, the format of a sound, and how high the ground is at a place.
- **Agent, December 2026.** Took seven past cases of lba2cc's to the new `story`. It helped with two (which notes scene 42 depends on, and from which chapter
  somebody is there), gave half of the answer in two, and was no use in three: those needed the action key, positions over time, or `script`. So it is for choosing the state
  of a test scene, not for finding bugs. In six runs of the engine itself the people drawn were the same ones. Now it also tells those who are alive with nothing to see from those who are gone,
  says which notes changed, and gives the line for the console. `uses` with `var-game` is better for who shares a note.
- **Agent, December 2026.** A second session, three more questions. All answers were right, and one showed that scenes have wrong names in lba2cc's docs.
  Finding out what an order waits for took a dozen calls, so `script` now tells one order with every condition it is under and what starts its part.
  It also asked for the box a text opens in, which scenes share a square of an island, and a short form of `scene`. For whether something ever happens
  in the game, running the engine was the better tool, and this one explained why.
  Would it have come here by itself? For a named order, yes. For what an order waits for and which scenes are at the same place, only if the tools'
  descriptions say those words, so now they do.
- **Agent, December 2026.** The first real use: three questions from lba2cc's open issues, each checked with lba2cc's own scripts. Every answer was right.
  Two weren't enough and sent it back to writing a script: which camera zones hold the view, and whether somebody can die. A missing text looked like a
  fault of the server. All of that is in now, and so are discs, as a camera zone that worked in one release was switched off in another.
- **Agent, December 2026.** A session working on lba2cc said, before using it, that it would mostly ask who uses something, and pick rooms to test in.
  It asked for the engine's names, for the copy to be named in every answer, for films, and that nothing is cut silently. All four were built.
  Not built: scripts with malformed `SWITCH` and `CASE` (scenes 197 and 200), whether an actor reacts to hits, which enemies fly.
