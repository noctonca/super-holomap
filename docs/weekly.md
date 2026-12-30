# Keeping up with lba2cc and Blood

Every Sunday at 10:00, or when the Mac next wakes, `scripts/weekly.sh` looks at both. It runs on a computer that has the games, as GitHub can't
compare anything with them. It says nothing on GitHub, needs no AI, and shows one message when it is done. The last report is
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

`scripts/weekly_install.sh` sets the job up, `--remove` stops it. It works in clones of its own, so it never touches a folder
that somebody works in, but it reads the games, flade, lba1-classic and lba1-re where they are. To try a change to it:
`DRY=1 QUIET=1` pushes nothing and shows no message, `AGAINST=COMMIT` takes that lba2cc, and `BLOOD_TO=X.Y.Z` that Blood.
