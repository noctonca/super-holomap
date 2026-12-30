# Keeping up with lba2cc and Blood

Every Sunday at 10:00, or when the Mac next wakes, `scripts/weekly.sh` looks at both. It runs on a computer that has the games, as GitHub can't
compare anything with them. It says nothing on GitHub and shows one message when it is done. The last report is
`~/.local/share/super-holomap/weekly/status.txt`; it names the folder with a log of each step.

**lba2cc** is what the drawing, moving and scripts are compared with. The newest is built and goes through all of `scripts/verify.sh`.
- Everything matches: its commit is written to `lba2cc.good`.
- Something differs: the last good one is checked again, to see that it isn't this computer, and then the commit that made the
  difference is looked for. If lba2cc changed on purpose, the check has to compare with the old way; if not, one of the two has a bug.
- Its names for orders and conditions differ from `agent/names.blood`: the report says where the new file is. A person or an agent puts it in.

**Blood**: a newer release goes onto a branch `new/blood-X.Y.Z`: the version, `package.lock`, the checksums for CI, and what `blood rewrite`
changes. It has to pass everything here, unpack at no less than nine tenths of the old speed, and pass GitHub's build on Linux and Windows.
Then `scripts/ship.sh` puts it on `main`, which makes a release. If anything fails, the project stays at the version it has. It is
tried only with an lba2cc that matches. It also tries whether `scripts/wasm-ld.sh` is still needed. The other two
workarounds, for `VCRUNTIME140.dll` ([CI](ci.md)) and for the toolkit's waiting poll ([web](web.md)), have to be tried by hand.

## When something needs a look

Then, and only then, `scripts/weekly_look.sh` starts Claude Code in the background, with `scripts/weekly_look.md` as its task. It finds out what it is,
prepares a fix on a branch `new/look` if there is one, or the text of an issue, and writes `REPORT.md`. Its first line is shown as a message. All of it is in a folder
`~/.local/share/super-holomap/weekly/look/DATE-ID`. To use a fix, read it, and then ship it as any other change:

```sh
git fetch ~/.local/share/super-holomap/weekly/look/DATE-ID/repo new/look
git log -p main..FETCH_HEAD
git merge --ff-only FETCH_HEAD && scripts/build.sh && scripts/ship.sh
```

It reads what others wrote, with nobody watching, so it can't publish anything. Its commands run in Claude Code's sandbox: they write only in
that folder, read nothing else at home but the games and the sources to compare with, and have no internet, keychain or GitHub. If this
Mac's sessions reach the model through a proxy (`ANTHROPIC_BASE_URL` in Claude Code's settings), so does this one, and without the proxy it doesn't run. It stops after
three hours or at a set cost. A problem that it has reported on isn't looked at again the next week: the message is repeated.
The checks that run LBA1's own program, or need sound or
graphics, can't work in there; `ship.sh` runs them with all the others. `settings.json` in the folder has the limits. Delete a folder when it is dealt with.

## Setting it up

`scripts/weekly_install.sh` sets the job up, `--remove` stops it. It works in clones of its own, so it never touches a folder
that somebody works in, but it reads the games, flade, lba1-classic and lba1-re where they are. To try a change to it:
`DRY=1 QUIET=1` pushes nothing and shows no message, `AGAINST=COMMIT` takes that lba2cc, and `BLOOD_TO=X.Y.Z` that Blood.
