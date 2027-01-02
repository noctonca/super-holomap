# UX rules

How the viewer's parts are put together, and why. [People.md](people.md) says who it is for; these rules are for the fan. They are adapted from rules
written for another menu, and the reasons behind many of them are the [Laws of UX](https://lawsofux.com). What doesn't apply here was left out.

A change that breaks a rule changes the rule here too, with the reason, or doesn't land. Each rule says how it is checked:

- **unit**: a test in `viewer/`, run by `blood test`.
- **page**: the web build in Node, as `scripts/page_test.mjs` runs it. `present` gives every text, box and picture with its place, so this can count key presses, too.
- **measure**: a number taken by hand from `present` or from a picture, such as a contrast.
- **eye**: somebody looks, at 1024 by 710, in a small browser window and in a large one.

**Not yet** marks a rule that the viewer breaks today, and **open** one that waits for a decision. Both go once they are settled.

## Who and where

- **The fan knows names, not numbers.** The name of a thing comes first and whole; slots, scenes, sample rates and sizes come after it. *Reason:* nobody
  remembers "scene 49". *Check:* eye; page, that the name of an open room isn't cut at 1024 by 710. **Not yet.**
- **Mouse and keys, each alone.** Everything that a fan needs can be reached with only one of them. What only a key does is named somewhere on the screen.
  *Reason:* many never try a letter on the keyboard. *Check:* page, by going through each list of keys with clicks. **Not yet**: `F`, `O` and a few in rooms have no sign.
- **Desktop and web are one program.** Same keys, words and places. What a browser can't do is left out there, not shown and dead. *Reason:* one thing to learn, one to
  test. *Check:* page, which compares pictures with the desktop's.
- **One game is enough.** With only LBA1, LBA2 or the demo nothing points to what isn't there, and nothing looks like a mistake. What is missing is said once, in plain words, and
  what it means for the fan. *Reason:* most have one game at hand. *Check:* page, started with each game alone and with the demo.
- **The first screen moves and needs no manual.** It is the holomap, open, and it says what can be done next. *Reason:* people try things before they read.
  *Check:* eye, with somebody who hasn't seen it.
- **On the first page of the web version, one thing to do.** What to choose, where such a folder usually is, and that nothing is sent. File names only when something
  wasn't found. *Reason:* it is asked before there is anything to see. *Check:* eye. **Not yet.**

## The window

- **Places stay put.** Titles, groups, the band and the big box have the same place in every tab. What opens covers the view or stands beside it, and moves none of them.
  *Reason:* the hand remembers. *Check:* unit, `layout_tests`.
- **Everything is laid out from `layout.blood`**: 20 at the edges, 16 between what is side by side, 8 between boxes above each other. Boxes that are side by side start and end at the same height.
  *Reason:* a row that is off by a pixel makes all of it look broken. *Check:* unit, `layout_tests`, for seven widths and heights.
- **Smallest text 13 points, and only for a second line.** What has to be read is 15 or more. *Reason:* in a browser window under 1024 by 710 all of it shrinks: at 800 by 600, 13 is 10.
  *Check:* page, over all sizes in `present`.
- **Nothing is cut without a sign, and nothing runs into its neighbour.** Long text wraps, or ends in an ellipsis where the whole is a click away. *Reason:* half a name
  is no name. *Check:* page, text boxes against each other and against their cell. **Not yet**: voices of four lines in the smallest window.
- **A list that goes on shows that it does**: a bar at its side, and where one is in it. *Reason:* otherwise what is out of view isn't there. *Check:* page, for
  each panel with more than fits. The guide and the card of a place have one.

## What looks alike works alike

- **What can be clicked looks like it**: a frame, a key's chip, a picture, or a line that lights under the mouse. Plain coloured words are for reading. The same button has the same frame over a
  room, an island and the holomap. *Reason:* a word in a corner is a label until it has a box. *Check:* eye. **Not yet** in rooms and on the holomap.
- **The mouse can hit it.** At least 24 points high, and for a key in the band the word beside the chip belongs to it. *Reason:* people click the word, as it says what happens.
  *Check:* page, over all targets. Chip and word are one target in the band. **Not yet** for the two halves of the arrows.
- **The mouse's arrow becomes a hand** over what takes a click, in the browser at least. *Reason:* in a picture of a room nothing else says who can be clicked. *Check:* page. **Not yet.**
- **Pictures and arrows: the first click chooses, the second opens. A line that leads somewhere goes there at once.** *Reason:* looking through pictures shouldn't open them, while
  a line has nothing more to show. *Check:* unit.
- **One thing chosen, and it is seen.** The plasma is for the open group, the plain blue-green for what is chosen in a list, red for a slider. Nothing else has them.
  *Reason:* the one that differs is what the eye finds. *Check:* eye, in every set. **Not yet** on the holomap's sheet, where the picture covers the mark.
- **A state isn't shown by colour alone.** *Reason:* a word that turned white says nothing to somebody who didn't see it before. *Check:* eye. **Not yet** for a story that the guide has set.
- **Contrast: 4.5 to 1 for text, 3 to 1 from 22 points on and for frames**, against the lightest that can be behind it, as the sea is there. *Reason:* the picture behind is the games' own, and differs.
  *Check:* measure; unit for a colour on a plain fill. **Not yet**: `VOICE` on `SELECTED` is 3.9. The guide uses `MENU` there, which has 6.9.
- **The look is the games'**: their colours, one frame, one font. No second style for something new. *Reason:* it should feel like a part of them. *Check:* eye.

## Keys and the band

- **The band tells what works now.** Its keys are those of what is open, the way back is the last at the right, and the first words are where one is. *Reason:* it is the only
  help that is read. *Check:* unit, `legend_tests`: each chip does what its key does.
- **Every chip has its letters.** *Reason:* an empty chip is a key that nobody can find. *Check:* unit, over the keys of all lists, not a list by hand.
- **Keys with one meaning everywhere:** Enter opens or goes, Escape goes back, Tab changes the game, `/` searches, `G` opens the guide, `F` full screen. No panel gives these another.
  Arrows and Page Up and Down always move through what is in front. *Reason:* a few keys that are always right are worth more than many. *Check:* page, each in every state. **Not yet**: `/` and `G`.
- **A key that can't do anything here says so**, in the band, or does what it does elsewhere. *Reason:* silence looks like a fault. *Check:* page: every named key changes the screen. **Not yet.**
- **One word for one thing, and one thing for one word.** "Next" says next what, if two things could be meant. A button, its panel and its key's word are the same.
  *Reason:* words are how people find the way. *Check:* page, no word twice on a screen with two meanings. **Not yet**: the guide's panel is called "The campaign".
- **Letters belong to whoever types.** While there is a box to type in, no letter is a key, from the key press that opened it on. *Reason:* "r" mustn't lead to another room.
  *Check:* unit, `find_tests`; page, with letters right after `/`.

## Going and coming back

- **Escape goes back one step, to where one was**: the same place, line, size and angle. At the end of the way is the sheet, never the end of the program. *Reason:* people
  follow a link only if they can come back. *Check:* page, which goes and comes back from each kind of link and compares.
- **A link leads to the thing itself**: to the person, the line, the moment, not to the tab it is in. *Reason:* otherwise the search begins anew. *Check:* page.
- **At most three steps** from anywhere to a thing whose name one knows, and one to the guide or the search. *Reason:* see the fan: they come for one thing. *Check:* page, counted. **Not yet.**
- **Nothing is lost by looking.** What changes what others see, as the story does, says so and has a way back beside it. *Reason:* people try more if nothing can break. *Check:* page.
- **What was read is remembered**, as the folder is: the guide's chapter and step. *Reason:* one comes back after days. *Check:* page, opened twice. **Open.**

## The story and what it gives away

- **Nobody is told more than they asked for.** What comes after the guide's chapter is only said to be there, without its words. That holds for the card of a place, and for
  everything new that tells of the campaign, such as a search. *Reason:* some are in the middle of the game. *Check:* unit: nothing of a later chapter in any row. Names of people, places and things aren't hidden,
  as the tabs show them too. **Open.**
- **Turning to the next chapter is a step that one takes knowingly**, and the chapter that is open can be seen to its end before. *Reason:* whoever skips by mistake misses a part
  and reads ahead at once. *Check:* page. The way on is below a chapter's last step.
- **Chapters are counted as a reader does**, 1, 2, 3, whatever number the engine has. The engine's is for the server and the Story panel. *Reason:* "Chapter 0 of 15" and a jump from 7 to 9
  look like faults. *Check:* unit. **Open.**

## Words

- **Plain words first, the file's word after them.** Somebody who is clicked is first a person: who, what they carry, what they say. Their scripts are one step further.
  *Reason:* the scripts are for the curious, and everybody clicks on Zoé. *Check:* eye. **Not yet.**
- **What the files don't tell isn't made up.** What is this project's own word is said to be so in the docs, and a guess isn't shown as a fact. *Reason:* the viewer and the server must agree, and others
  rely on them. *Check:* eye.
- **The band speaks in short sentences**, one at a time, and leaves out what it doesn't know. *Reason:* it is read in passing. *Check:* page, none longer than the room before the first chip.
- **A search takes what people type**: no accents, capitals or marks needed, and any part of the name. If nothing is found it says where it looked. *Reason:* nobody types "Tralü".
  *Check:* unit, `find_tests`.

## How fast

- **Something changes in the frame that a key or click lands on**, and what takes longer than 0.4 s says so. *Reason:* otherwise it is pressed again. *Check:* `scripts/pace.mjs`, and measure.
- **Long work is done in pieces between frames**, as stills and the rooms of a brick are. *Reason:* people in the room go on living meanwhile. *Check:* `scripts/pace.mjs`.

## Looking it over

After a change to what is on the screen: the holomap, a sheet of each group, an open room, an island, a model, a film, and each panel, in both games.

1. `blood test` and the page test pass.
2. Only what was meant to change did, in pictures from before and after.
3. At 1024 by 710, at 800 by 600 in the browser, and at 1920 by 1080: nothing cut, nothing over another.
4. Each key in the band, pressed and clicked, chip and word; then Escape until the sheet.
5. The same with one game, and with the demo.
6. Somebody who doesn't know it finds the thing that they came for. Write down where they looked first, in [people.md](people.md).
