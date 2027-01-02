# Using the viewer

Give it the folder of either game, both, or one that holds them, up to two folders down; with none, it
asks. The image of a CD (`.bin`, `.iso`, `.img`) in such a folder counts as a copy too, and nothing is unpacked. Of several copies of a game it takes the one with the most of its files. If that one has no films, music or voices,
they come from another copy in the folder, such as the CD's image beside an installed game. A set whose files aren't
there is left out, so the demos open too, without a holomap, of which they have only a part, and LBA2's without its animated sprites.
A demo says so beside the game's title. It is known by its scenes: most of them are one and the same, put in place of all that it leaves out. LBA1's, of
October 1994, has 3 of 120 scenes of its own, and the room in place of the others is there once. LBA2's has 13 of 185. One whose file is damaged is left out as well,
and the band first says which file that is, until you do something: "BODY.HQR can't be read, so LBA2 has no models or
people in its rooms." What exactly is wrong is printed in the terminal.

With both games, Tab or a click on a title goes to the other one, at the same kind of set where it has
one. The rows under the titles are groups, and keys 1 to 7 open them. A group with more than one set has a row for
each over its pictures; click one, or press the group's key again for the next. Each group opens at the set you
were last at, and each set remembers what you chose. With something open, its own row goes back to the sheet. The keys that
the band below names can be clicked as well.

It starts at the **holomap**, open, and with both games at LBA2's: Twinsun as the game shows it, with arrows over its islands. Left and Right
go to the next place, and the globe turns there as in the game, in half a second. Drag it to turn it freely, and what
comes near the middle is chosen, as in the game; Up and Down tilt it. + and - go closer and further, Home goes back to the first place,
and Page Up and Page Down go to another planet. Left alone for ten seconds, it turns by itself. Enter, or a click on
the chosen arrow, opens an island's plan, which grows out of the globe. There the arrows are places in the game: Enter
opens the room, or flies over the island from that spot, and Escape comes back to the plan and then the globe as you left
them. A plan opened from the sheet goes back to the sheet. On a plan Up and Down go to the nearest place that way, as the game's keys do, and Page Up and Page
Down to another island's.

Large arrows are the places that the game has a name for, shown as the game spells it out; small ones have none, and show their room's name, if there is one,
or their scene's number. Places at one spot share an arrow, and the band says "2 of 16 here": Left and Right go
through them one by one. Scenes that the game never put on its map, such as the cutscenes, have no arrow, nor does
Sendell's Well, which has no plan. In the game an arrow appears when the story gets there, Enter only opens the
island that Twinsen is on, and he is on the map; here all arrows are there from the start, and he isn't. The game shows a globe in the colours of the island he
is on, so here each has those of one of its islands: Citadel Island after the rain, the Emerald Moon, Otringal, and the Island of the Wannies below
the gas. Citadel and Celebration have a second plan, for later in the story, on the sheet and with Page Down; its places open the later island.
If the game would turn a globe the long way round, it goes the short way here.

LBA1's holomap is one globe, and Enter on a place opens its room. The keys are the same, but there is no other page. The
globe turns at LBA1's pace, a second and a half, with the game's square in the middle; here the square then stays around
the chosen place, since many are close together. Left and Right go by the number of the room, but through those at one spot one after the other. Many
places have the same name in the game, so the band says which room it is. The game shows an arrow only for where the story
leads, and Twinsen where he is; here are all 119 places of its 120 scenes that were put on the map, and not him. The sea's colours move
with every picture in the game, so as fast as the computer was; here they take a step in 80 ms, which is a guess. The 100 journeys between
islands in LBA1's files aren't shown.

The large picture moves once you stay on something: a model turns, doing its first animation and then walking if it
can, an island is flown around, a room is built up from its lowest layer, and an animation plays. A model opens as
it was turned.

Click a picture or use the arrow keys, Page Up and Page Down, Home and End; drag the slider, or scroll over
the sheet, to leaf through. With Shift, Page Up and Page Down go ten pages.

All bricks of a page are drawn at one scale. Sprites have three, by their own size: 4 times up to 22 pixels,
twice up to 64, and as they are above that. B puts a light grey behind sprites and bricks, for the dark
ones. Under a brick is how many of the game's rooms have it. Enter opens the first, and Escape comes back; bricks in none may
be in the pieces a game swaps in.

Each of LBA2's animated sprites is one picture that plays when it is chosen, and P holds it at a frame or
lets it go on. A frame takes 80 ms, which is a guess and not the game's own timing. A picture that can't be
read is a red square, and the reason is printed in the terminal.
`build/viewer --shot OUT.png SET PICTURE DIR...` draws one frame to a file, no window, and `--explore` does
the same for an open room, model, screen or island. A film is drawn ten seconds in. SET counts from 0 in the order of the rows, LBA1's first, or is a title, like Films.
`--size 1728x1080` before either makes the picture as large as such a window.

Without a folder on its command line the viewer asks for one, and opens it by itself from then on. If no game is in it any more it says so and
asks again. O chooses a folder more: a game that isn't open is added, and another copy of one that is takes its place, while the other game stays. The folders are kept, one in each line, in `~/Library/Application Support/Super Holomap/folder.txt`, or `%APPDATA%\Super Holomap\folder.txt`
on Windows. A folder on the command line is only for that time. The web page remembers if it is
asked to ([web.md](web.md)).

`/` or the button Search looks through both games from anywhere: everybody with a name in each scene, rooms and islands, models, sprites and pictures,
films, music and sounds, the steps of the story, and the words of all voices. What fits best comes first: the whole name, its beginning, a word's
beginning, any part of it, and then all the words in any order. The open game is above the other, and each group has its best three and how many
more there are; what is said is only counted beside anything else. Up and Down choose, Page Up and Down go from group to group, and Enter or a click
goes there, from where Escape comes back to the list. Of a later chapter than the guide's it says only that there is something.
Where the story guide was is kept too, in `guide.txt` beside that file, or in the browser.

The films' titles are this project's own, as the files only have names such as BATEAU; neither game shows any: LBA2's Travel Token plays the films seen so far, one after
another, and so does the television in scene 58 of LBA1, both without a list. `reels_titles.blood` has them, and a film's facts and the
search have its file's name as well.

F goes to full screen and back. A larger window shows more pictures, somewhat larger, and more of the room
or island that is open; it can't be made smaller than 1024 by 710 points. In a window wider than about 1540
points an island is drawn at half the display's resolution, to keep flying smooth.

**Films** has the 23 of LBA1 and the 34 of LBA2, where the files are there: LBA1's are read out of the CD's image beside the
game (`LBA.DOT`) or from a folder `FLA`, LBA2's from `VIDEO.HQR` or out of the image. They have the names of their files;
the games give no others. Each has a still: the first picture from two seconds on that isn't dark or plain, or the best of
the first nine. The stills come one by one. The chosen film's beginning then plays, small and silent.

Enter, a click on the chosen one or the button plays it with its sound. P, Space or a click on the picture pauses it. Left and Right go five
seconds back or on, Home to the start, and a click in the bar below anywhere. `.` and `,` go to the next film and the one before, and Escape stops it.
At its end the last picture stays, and P plays it again. LBA2's films can only be read from their start,
so going back takes a moment, up to two or three seconds near the end of the introduction; the sound goes on until the picture is there. So
does a film's sound have to be made before it starts: half a second for the introduction, much less for others.

The picture is where the sound is, so they stay together. LBA2's introduction has voices in three languages and is played in English, as
the game does. LBA1's films light up out of the dark as in the game. Both games darken the last picture once a film is over; here it stays.
LBA1's sound is four times as loud as its sound driver mixes it, which is quiet next to the rest here. Two of its films, `FLUTE2` and `GLASS2`, ask the game for music, piece 26 of its MIDI, the flute: it is heard with them if `MIDI_SB.HQR` and
`SAMPLE.OPL` are there, and as loud as the piece is under Sounds.

**Credits**, in the same row, are the end credits of each game, with the same keys: who made it, everybody who walks past, and the music, which begins again
when it ends. LBA1's are a scene of the game, number 119, that no way leads to: 2:30. LBA2's have a file of their own, `LBA2.HQR`: 1:53. One of
those who come by, a flower with a face, is in no other file of the game. The music is a piece of the CD, or MIDI for LBA1 without it, and without either they are silent.

The full-screen pictures are under Pictures, as Screens. Each is in its own palette, which the facts give the slot of;
LBA1's menu is in the game's main one. A picture has a name if the game's source has a constant for it. In LBA2 that
leaves 22 without. Slot 2 of the GOG release says "DEMO", and is what the source calls the title. One opens like a
room, in one piece, and nothing moves in it.

Click a chosen room again, or press Enter, to open it. Drag, scroll or use the arrow keys to move, as far as
the room goes; a mouse wheel or + and - zoom in whole steps. A room too large for the window has one step
more below 50%, shrunk to show all of it, so its pixels are averaged there. Page Down takes off the highest
layer and Page Up puts it back; layers with nothing in them are passed over. ] cuts a row off the front,
along both front walls, to see what is behind them, and [ puts it back; Shift with Page Down and
Page Up does the same, for keyboards without those keys. Home brings back the whole room,
and End leaves only its lowest layer. Escape goes back. LBA1's outdoor places are rooms too. The
pieces a game swaps in, such as a roof that opens, aren't here.

An open room has its people and things in it as the scene starts, and they live from there. Twinsen isn't
there unless you put him there, nor are shadows. T takes them all out and puts them back, and H adds those the game has but hides. Whoever
stands on a layer or a row that is taken off goes with it. The picture beside the sheet shows the room alone.

Each of them has a track, which is where to go, and a life, which is what to decide. Both are run, as at the beginning of a new story unless you set it elsewhere:
people choose their tracks, react when they arrive, get in each other's way, carry each other, talk and tell each other what to do.
"Start" beside a track in the panel makes somebody walk it from where they are.
P, or "Stand still" in the corner, puts everybody back; P again lets them live from the start. How it was left holds for the rooms after it.

What somebody says is shown below, in their colour, and all wait meanwhile, as in the games. Space or a click goes on, and so does the time it takes to read. Nobody says the
same again within ten seconds. Voices are off until you ask for them with "Voices" in the corner, or V while no script is open; then whoever speaks is heard, in every room, until you turn them off again.

W, or "Twinsen" in the corner, puts Twinsen in a room: click the floor, or press Enter for where one comes in. Drag him somewhere else, turn him with Q and E, and press A for the
action key, so that people near him talk to him. All have buttons too, and W again takes him away. He only stands there, but he is seen, near and in the way, and scripts ask about that.

Much of what they do depends on how far the story is. Y, or "Story" in the corner, opens what the scripts of this room ask about it: the chapter, what
Twinsen carries, and the notes the game keeps. Those have only numbers in the files; most have words here, read out of what the scripts do with them, and the rest show as "Note 43". The arrows or - and + set one to the next value that has another
answer somewhere here, and everybody begins to live again by that, with Twinsen where he was. In LBA1's Citadel tavern, for example, chapter 9 has it closed down. What you set holds for
all rooms and islands of that game until "Start over", or until the viewer is closed. It changes what the scripts ask, not the rest that would have come with
it: the chapter alone doesn't give Twinsen what he would have by then.

The chosen line also says in how many other scenes a script changes it. R goes to the next of them, where Y opens the story with the same line chosen, and Escape comes back.

G, or "Story guide" beside the title, tells the campaign itself: what happens and why, one chapter at a time, so that you read no further than you want to.
It opens beside the holomap, a room or an island. From anything else it opens the holomap, and closing it goes back. Chapters are counted from 1 on; LBA1's own numbers, which the Story panel and the server have, begin at 0 and leave some out.
Left and Right turn to another chapter. A click on a step, or R, goes to where it happens, and Escape comes back to where the guide was opened. It also sets the story to just before that step: the storm is there or over, and people are where they are by then, doing
what they do. Whom the step is about has a frame around them, or the spot where they will appear. S opens their script at the order that the step is in, with its words to read or to hear, and Escape then comes back to the guide.
After a chapter's own steps come the paths beside the story that can first be gone then, each with its name: what the story doesn't need, such as Zoé's broken car, the pirate's treasure in LBA1, or where boxes for clovers
are. They open like any step, with the story as it is by then. Beside the list a bar says how much more there is, and below its last step is the way on to the next chapter.
Under a step is what it brings: the films that are shown, with a still, and the things that Twinsen gets, turning. 1 to 4, or a click, opens one in its own tab, and Escape comes back to
the step. A film that isn't in this copy is named all the same. What can be had at any time, like the gems, isn't there.
How the story is at each step isn't in the files: it is worked out from what the scripts ask for on the way ([how that is checked](checks.md)), so what no step needs may be otherwise in a real game. The Story panel shows it, and sets it back.

On the holomap a line goes through the places so far, as far as the chosen step: bright for its chapter, darker for those before. Up and Down go on and back with it, and the globe turns along. An island's plan
shows only the chapter's own way. The line stays when the guide is closed, until the guide is back at its first step. The words are this project's
own, and each step is tied to the order of a script that runs at that moment; where the game leaves the order to you, it is one way through. It doesn't set the story: that is Y.

I, or "About" in the corner of the holomap, tells about the chosen place beside it: what of the campaign happens there, who is there by name, what is hidden, its music and its ways out. An island's card has its places. Of the
campaign it tells no more than the chapter that the guide is at, and only that there is more. Each line leads to what it names: a step with the story as it is then, somebody to their script, a piece of music to its sound.
Up and Down choose a line, Enter or a click follows it, and Escape comes back to the card. With no line chosen Enter goes to the place itself. Left and Right go from place to place. The people are those of the scene's file: some are only
there at some time in the story, and those without a name here are only counted.

Some orders aren't run, and the panel says so beside them:

- Whoever comes to one of these stops living there, since what follows depends on you or happens elsewhere: a question with a choice, another scene, the end of the game.
- These are passed over, as the rest of a life makes sense without them: fights and what is thrown or given; films, pictures, music, sounds and what the screen does; the camera; the inventory and the holomap;
  pieces of a room that are swapped; in LBA1 also Sendell's message; and whatever would be done to Twinsen himself, but for his notes.

A way out is marked under the mouse, and the words below say where it leads: a room by name or number, or an island.
Click it to go there; the view starts where one would come in. D marks the next way out and Shift with D
the one before, and Enter goes through. Escape goes back one way out at a time, then to where you began: the plan of the holomap, or the
sheet. Every way out in the files is there, also those the game only opens later in the story.

Click somebody or something in a room, or press S for the next one, and a panel opens over the room that says who it is: a name or a kind, what they carry,
what hurts them, which is which of Twinsen's weapons and from which magic level ([the rules](rules.md)), their part in the story, no further than the chapter of the guide, and everything they say. Beside that are their two scripts in words: where to go, and what to do. L or a click changes between the three; a wheel, Page Up and Page Down go through a long one,
and Escape closes it. The files have only numbers for everybody but Twinsen. What people and things are called here, as in "Zoé (no. 4)", is this project's own: a name
where the game tells it, else what one sees, such as "Grobo in a red beret". It goes by the model that somebody starts with. Scripts go by the numbers. Point at a line that names one, and it is
marked in the room; click the line to read theirs. "Its model" opens the model, and Escape comes back.
What ran in the last round is lit: the step of a track they are at, or the orders of a life, with a short answer beside each question, such as "no, 2 400" for how far somebody is.
Point at a cupboard, a plant or a bin where something is hidden, and the band says what, and in what number. Of several kinds Twinsen gets only one.
Where people and ways out overlap, the smaller one is meant, but a sliding door never hides its way out.
S goes to those with a name first, and to Twinsen last; over a script it takes them by number.

If your copy has voices, what somebody says can be heard: click the words, or "Play" over them, and again to stop. The line that plays is lit.
V goes to the next line with a voice and plays it, and Shift with V to the one before, round at the ends. Another script, another room or
Escape stops it. The people in the room go on meanwhile. A few lines have no voice: in LBA1 a sign that is only "¥", in LBA2 five texts that are empty.
What the words mean was read in the games' source ([more](checks.md)).

In an open room, model, screen or island, . goes to the next one and , to the one before. A model keeps the angle and
the size. One that can't be read is said to be, and what was open stays; the same key again goes past it.

LBA2's outdoors is under Islands, and opens the same way. Up and Down fly ahead and back, Left and Right
turn, Page Up and Page Down rise and sink. P goes around the place by itself, until you fly on or press
it again. The small map shows the land, lighter where it is high, with the camera as a white dot and a
line to what it looks at; M takes it away. Drag or scroll to look around; a mouse wheel or + and - go
closer and further. The water moves as in the game. "Emerald Moon, unused file" is `MOON.ILE`: lba2cc's
source of the game never loads it, and its ground is stored in another way than the rest. It opens as the
large picture shows it at that moment, an island that you flew over is where you left it as long as the
viewer is open, and Home goes back to its first view. The camera keeps out of the ground, and climbs
before it comes to a cliff. H shows the things and people that the story hides at the time, all at once, also those
that take each other's place; whoever has left is not there either. Rain isn't there, and the fog ends the view where the game's does.

The game leaves out whatever has a corner too close to the eye, so a house you come near is suddenly gone. C, or "Clear" in the corner, cuts it off
close to the eye instead and draws the rest, and the camera can come lower. If you follow somebody whose script is open, what hides them is drawn
see-through. Both are as in lba2cc's `fix_near_scenery`. C or "1997" goes back to the game's own way, in which every island opens first.

What stands on an island also comes and goes with the story, as in the game: on Citadel Island the Esmers' saucer stands in the harbour and later gives way to barricades, and the stolen
shuttle lies in a meadow once it has crashed. The guide, and Y, set that too. A door, or another way to Citadel or Celebration, leads to the land as it is by then; the list of islands has both.

People, animals, vehicles and doors are there as at the beginning of the story, or as Y sets it, for all scenes of the island at once, and live by their scripts as in a room. T takes them away
and brings them back. The games have one scene of an island at a time; here those of all its squares are there at once, each as it is
in its own scene. Of several scenes for one place, only the first is shown. Citadel and Celebration have the same people on their later land.
Each scene lives by itself, with its own notes, and knows nobody of another. Whoever doesn't belong to the beginning leaves at once, so nobody is near Twinsen's house then.
You don't see that: each scene has lived for five rounds, a fifth of a second, before it is shown, by when all who leave at once have left and all who start in the air have landed.
Without Twinsen most have little to say: no. 4 of scene 92 speaks after 13 seconds, no. 3 of scene 60 after 53. Shadows are left out, and so is everybody in the picture beside the sheet.

W, or "Twinsen" in the corner, puts Twinsen there as in a room: click the ground, or press Enter for where one comes into the nearest scene. He stands on what you click, also on a bench or a roof if
its top is there, and beside it if you click a wall. Where the water is deep or the slope too steep for him he can't stand, and the band says so. Drag him, turn him with Q and E, press A for the action
key, and W again takes him away. He is in the scene of the square he stands on, and only those there notice him; dragged onto another square he is in that scene, and no longer in the first.

People speak only while Twinsen is in their scene, or while you have their script open, and then also what their script has others say; so nothing is said over a flight. Their scene waits until the words are read, the
others go on. Closing the script ends it. The script shows what ran, with the answers, as in a room, and "Voices" in the corner beside it lets them be heard.
After a break of more than ten seconds, as with the window hidden, all go on from where they were.

Click a house, a tree, a fence or anything else that stands there, and the line below says what it is, until the view moves. The game only numbers these models: what they are
called, and what kind of thing each is, are this project's words, put there by looking at every one. Two have no shapes, and so no name.
For people and things the panel has the kind, and for models, objects, sprites and LBA2's "World" so has the list beside the picture. What a thing is was told from how it looks, what its
scripts do and how it moves in its scene, and for an object that Twinsen carries from what the engine does with it.

Click somebody, or press S for whoever is nearest to the middle and then for the next, to read their scripts in the same panel as in a room.
S and a click on a line that names somebody fly there, to a side from which they can be seen; the view then goes along with them until you fly on. "Start" beside a track makes
them walk it, and "Its model" opens the model.

A chosen model opens the same way. Drag, scroll or use the arrow keys to turn it. A mouse wheel zooms to where the
mouse is, + and - to the middle, and Shift with the arrow keys then moves over the model, to its face for one. R lets it turn by itself, and stops it. It plays its animations, at the game's own speed: Page Down and Page Up go to the next
and the one before, and P stops and starts. The game's character table says which go with which, and
what for, up to its number 47 (24 in LBA1); past that they have only their number, as in "Animation 212". Both
games have a character for each way Twinsen can behave, so "Walking, Sporty" is his walk in that one; one that he
has in several says none. A model that several characters share has the animations of all of them. It stays in place: the steps that an animation takes through
the world, and turns of the whole body, are left out. Seen whole, a model whose pose reaches out of view is followed.

Under the sheet is what a model is, and / finds one by it: "rabbibunny", "tank". A few have only their number, where it isn't clear what they are.

All 469 of LBA2's models are here. Coloured glass tints what is behind it; with nothing behind, it is
drawn as over a black screen, so it comes out nearly black. LBA1's 132 have
another format, older drawing code (`old.blood`, `oldfill.blood`) and no textures. They are lit as
in the game's menus.

Objects, the second set of the models, are what Twinsen carries, and open and turn the same way, without animations.
Their names come from the inventory's texts in your `TEXT.HQR`, in English; LBA1's are the start of a description. In
LBA2 the first 54 slots are the inventory. The other 45 objects are things thrown or flying about, which the game
never asks for a name of.

Sounds and voices show their shape, from first sample to last, so a short one looks as wide as a long
one. Under a sound is its name, if it has one, or else its length; under a voice are the first words it says.
Enter, P or a click on the chosen one plays it, and again stops it. A line goes along the wave as it plays,
and under a sound is what is heard at that moment, 20 thousandths of a second of it. The words of a long
voice come in pieces and move on as it plays, by a guess: the files don't say when a word is said, so each letter is given the
same time, and the words can be ahead or behind. They come from the games' texts: voice 7 of a file is text 7
of the same place in `TEXT.HQR`. The voices are those of the first language there is, English before
French, German, Spanish, Italian and Portuguese. They are in the folder `VOX`, and
what isn't there is read from the CD's image if one is beside the game, as with `LBA2.GOG` in LBA2's older GOG release.

R, "Room" or "Island" in the band, goes from a voice to where it is said: that opens with the script of whoever says it, at that line, and V plays it there. Again it
goes to the next place, and Escape comes back to the voice. In LBA1 757 of 898 voices are said in a room, in LBA2 749 of 1,229, and 357 more only outdoors.
The others have no such way: they are signs, the program's own or in no script.

Press / to find a voice by its words, and type some of them: "funfrock" or "book of bu". Capitals, accents
and punctuation don't matter. Enter or an arrow goes to the next that has them, and Escape ends it and stays
there; meanwhile every letter is part of the words, P and F too. It works for whatever else has a name here: islands,
LBA2's named sounds, and its rooms where they have names.

Only 22 of LBA2's 607 sounds have a name here, after what lba2cc's source calls the ones that the program
plays by itself. The rest, and all 230 of LBA1's, have only a number, and the viewer says so.

**Music** is beside the sounds and voices. LBA1 has 33 pieces and LBA2 25, each with its whole wave and, on the right,
its length, how it is stored and how many scenes play it, by the number that a scene begins with or by what its people do.
Enter, a click on the chosen one or the button plays it: above are its pitches, low ones left, and below is its wave. P, Space or a click
pauses, Left and Right go five seconds, Home goes to the start, and a click in the wave anywhere. `.` and `,` go to
the next and the one before; the next also follows by itself, and after the last it stops. R or the words at the top right go to a place where the piece is
heard, each time to another, and Escape comes back to where the piece was. In an open room M or "Music" in the corner goes to the piece it begins with, if it is here.

Few pieces have names. LBA2 names three itself, on the jukebox in scene 3 of Citadel Island, whose script plays them: The Empire, Honey Bee and LBA's Theme.
Dream, Menu, Flute and Logo in LBA1, and Menu and Logo in LBA2, are after what the two sources call them, and so is Funky rock, which the band in LBA1's Twinsun
Café plays, and only its CD has. LBA1 has no jukebox. The others
have the name of their file, or the number of their track or MIDI piece.

What the releases have:

- **LBA1** has its music twice. Numbers 1 to 9 are CD audio, which GOG's release keeps in the image `LBA.DOT`. All 33, from 0 to 32, are also notes for a
  sound card, MIDI, and two thirds of the rooms begin with one that is only that. As in the game, a number that the CD has is played off the CD and the others
  are MIDI; without the image all are. 0 and 18 are the same, and so are 8, 9 and 32, and 24 and 25.
- **LBA2** in GOG's and Steam's newer release has a folder `Music` of 25 Ogg Vorbis files. GOG's older one has the theme as `LBA2.OGG`, and the
  other 24 as WAV files in the image `LBA2.GOG`. The demo has nine of them in a folder.

MIDI sounds here as it does with the Sound Blaster 16 that GOG's release is set up for: the notes in `MIDI_SB.HQR`, the instruments in `SAMPLE.OPL`, and
the card's FM chip. There is no General MIDI version (`MIDI_MI.HQR`). A piece ends where its notes do, and rings on for 2 seconds. None goes round by itself:
in the game it is quiet then, until something asks for music again. Of the CD's nine pieces the MIDI version is only heard without the image.

The page for the browser plays the same from the same files ([more](web.md#the-music)).

LBA2's rooms have names when `scripts/build.sh` finds lba2cc's `docs/SCENES.md`; it writes them to
`build/names`, not into this repository, as the list they come from has no licence. LBA1's have only
numbers.

It looks like the games' menus, after the LBA2 menu prototype and the "LBA Classic UI" design system:
colours from LBA2's menu palette, one bevelled frame, plasma on the chosen row and red plasma on the
slider. The sea behind is LBA2's menu picture, read from your `SCREEN.HQR`; with LBA1 alone it is
dark blue. The plasma and the letters on the keys were made for this, not taken from lba2cc.

It uses `ui`, Blood's own GPU toolkit. Blood's `audio` package makes and reads sound files but has no way to play them, so
`speaker/` calls the system's own from Blood: `NSSound` and `AVAudioEngine` on macOS, and `waveOut` on Windows. Where there is nothing to
play sound on, the viewer says so and films and music go on without it.

On Windows, what goes wrong before the viewer
opens is said in a message. Started from a terminal with `--shot` or `--explore`, it writes that there instead. The letters are drawn by Windows, so
their edges differ a little from a Mac's, and a line can break in another place; the rest of a picture is the same but for faint shades.
