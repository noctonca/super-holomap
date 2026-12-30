# What GitHub builds

`.github/workflows/build.yml` runs on every push to `main` and `new/...`, by hand, and on a tag. It has no game files, so
it can't compare anything with the games: `scripts/verify.sh` does that, on a computer that has them.

| Job | On | What it does |
|---|---|---|
| `checks` | Ubuntu 24.04 | `blood check`, `lint` and `test` |
| `macos` | macOS 15, Apple silicon | `blood test`; builds the viewer, packs it and starts it from the package |
| `windows` | Windows Server 2025, x86-64 | `blood check` and `test`; the same with the viewer and the unpacker for Windows |
| `page` | Ubuntu 24.04 | builds the web page with LLVM 18's `wasm-ld`, as a proof; `scripts/publish.sh` puts it online, by hand |
| `downloads` | Ubuntu 24.04 | both packages and `SHA256SUMS`, as one artifact that is kept with the run |
| `release` | Ubuntu 24.04 | only on a tag: a draft of a release with those files |

GitHub has few Macs, and a job has waited more than ten minutes for one. So `macos`, and `downloads` which needs it, run for `main`, for a
tag, and by hand: `gh workflow run build --ref BRANCH`. Other branches are checked on the other systems.

A job has no game to open. `scripts/made_game.py` makes something that the viewer takes for one, with nothing of the games in it,
and `scripts/try_package.sh` has the viewer from the package draw a picture of that. It draws a second one with the font
taken away, to see that the package's font was in use. Nothing here opens a window or plays a sound. To see a package draw your own copy of a game:
`GAMES=../assets KEEP=shot.png scripts/try_package.sh Super-Holomap-macos-arm64.zip`.

## The packages

`scripts/package.sh` makes the one for the system it runs on, in `build/package`. Both have every licence text in
`licences/`, and `READ ME.txt` names the commit. On Windows the `.exe` has `fonts/` beside it. On a Mac the program looks
beside itself too, in `Super Holomap.app/Contents/MacOS`, where there are links to `Contents/Resources/fonts` and
`Contents/Resources/names`, as signing wants nothing but programs there. The signature is one that anybody can make ("ad hoc").
It seals the app, so after putting names for LBA2's rooms in, sign it again: `codesign --force --sign - "Super Holomap.app"`.

Blood 0.0.28 links a program for Windows to `VCRUNTIME140.dll`, which comes with Visual Studio's files and not with Windows.
`scripts/package.sh` has the linker put that library into the programs instead, and `scripts/try_package.sh` looks that none asks for it.

The icon is drawn by `scripts/icon.py`, from nothing of the games. What it writes into `app/` is committed.

## A new version of Blood

Its version is only in `workspace.blood`. `.github/blood.sha256` has the checksums of what CI downloads, and a version that
isn't in it stops there. Take the lines for macOS arm64, Linux x86-64 and Windows from the release's `SHA256SUMS.txt`, and make the
last one, for the program that installs it on Windows:

```sh
curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/vX.Y.Z/tools/install/install.ps1 -o install-X.Y.Z.ps1
shasum -a 256 install-X.Y.Z.ps1
```

## A release

Set `version` in `app/package.blood`, commit, and push the tag `v` with that version. The draft that CI makes is seen by
nobody else until it is published on GitHub. `scripts/draft_release.sh` refuses a tag that isn't the version in that file.
