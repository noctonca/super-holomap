# What GitHub builds

`.github/workflows/build.yml` runs on every push to `main` and `new/...`, and by hand. It has no game files, so
it can't compare anything with the games: `scripts/verify.sh` does that, on a computer that has them.

| Job | On | What it does |
|---|---|---|
| `version` | Ubuntu 24.04 | the number of the release that a push to `main` will make, or none |
| `checks` | Ubuntu 24.04 | `blood check`, `lint` and `test` |
| `macos` | macOS 15, Apple silicon | `blood test`; builds the viewer and the server for agents, packs them and starts them from the package |
| `windows` | Windows Server 2025, x86-64 | `blood check` and `test`; the same for Windows, with the unpacker |
| `page` | Ubuntu 24.04 | builds the web page with LLVM 18's `wasm-ld`, as a proof; `scripts/publish.sh` puts it online, by hand |
| `downloads` | Ubuntu 24.04 | both packages and `SHA256SUMS`, as one artifact that is kept with the run |
| `release` | Ubuntu 24.04 | only on `main`: signs proof of where the files were built, and publishes them as a release |

GitHub has few Macs, and a job has waited more than ten minutes for one. So `macos`, and `downloads` which needs it, run for `main` when
there will be a release, and by hand: `gh workflow run build --ref BRANCH`. Other branches are checked on the other systems.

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

The weekly check does all of this by itself: [weekly.md](weekly.md). By hand:

Its version is only in `workspace.blood`. `.github/blood.sha256` has the checksums of what CI downloads, and a version that
isn't in it stops there. Take the lines for macOS arm64, Linux x86-64 and Windows from the release's `SHA256SUMS.txt`, and make the
last one, for the program that installs it on Windows:

```sh
curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/vX.Y.Z/tools/install/install.ps1 -o install-X.Y.Z.ps1
shasum -a 256 install-X.Y.Z.ps1
```

## Releases

Every push to `main` that changes something in the programs, and passes every job, is published as a release. The file `VERSION` has the first
two parts of its number, and `scripts/next_version.sh` counts the third: after 0.1.4 comes 0.1.5. For 0.2.0, write `0.2` into `VERSION`.
Its notes are the first lines of the commits since the last one, so those are written for whoever reads them there. A change to the docs, the
tests or the web page alone makes no release.

`scripts/package.sh` writes the number into `version.blood` while it builds, so `super-holomap-mcp --version` says it. Built any other way it says `dev`.

CI has no games, so before the push `scripts/ship.sh` runs all of `scripts/verify.sh` on a computer that has them, and puts the web page online after it.
It also runs a check of your own, set once with `git config ship.check COMMAND`, for what must never be published.

The proof is GitHub's, that a file was built by this workflow from a commit here: `gh attestation verify FILE --repo noctonca/super-holomap`.
