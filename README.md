# hqr-blood

An unpacker for HQR, the resource archives of Little Big Adventure 1 and 2, written in
[Blood](https://github.com/anomalyco/blood) 0.0.25 to test the language's claims on a real job.

```sh
scripts/build.sh          # needs Blood, Rust, Clang and a checkout of lba2-classic-community
build/hqr-blood list FILE
build/hqr-blood extract FILE SLOT OUT
scripts/verify.sh         # tests, lint, every entry against C++, damaged archives against Rust
scripts/bench.sh          # speed
```

The scripts look for the games' archives in `../assets` (`ASSETS`) and for lba2cc in
`../lba2-classic-community` (`LBA2CC`). No game data belongs in this repository.

## Results, 2026-12-28

MacBook Pro, M1 Pro, macOS 26.7. rustc 1.98.1, Apple clang version 21.0.0.
C++ is lba2cc's `ExpandLZ` at a51a79d8, which doesn't check its input.

**Correct.** All 33,098 entries in 28 archives (GOG, both games) come out byte for byte the same
from Blood, Rust and C++.

**Fast.** 66.9 MB of packed entries unpacked from memory, one thread, 8 turns of 5 rounds:

| Version | Median MB/s |
|---|---|
| C++, `-O2`, no input checks | 500 |
| Blood, release (overflow and bounds checks on) | 432 |
| Rust, release with overflow checks | 410 |
| Rust, release | 408 |

All of them copy a byte at a time and none is tuned. This says nothing about other kinds of code.

**Safe on this input.** 16,000 truncated or bit-flipped archives (4 archives, 4,000 each): no crash
and no hang, and the same verdicts and bytes as Rust. Evidence, not proof: Blood lists known gaps in
its ownership checker.

**Testable.** With `hi << 4` changed to `hi << 3`, every hand-written test still passed and the
round-trip property failed on its first seed. Blood cut the 70-byte input to 21 bytes, or 20 with a
bigger `--shrink-probes`. The archive reader is tested on an in-memory file system, with no change
to its code.

**Quick to check,** for a program this small; median of 8, each edit new:

| | Blood | Cargo (the Rust version) |
|---|---|---|
| Check, one-line edit to the decoder | 47 ms | 79 ms |
| Test, one-line edit to the decoder | 951 ms | 661 ms |
| Test, edit to `main` only | 398 ms | |
| Check, nothing changed | 9 ms | |

The two programs and their tests differ, so read the columns separately. After an edit to `main`,
10 of 12 tests came from the cache. The two property tests ran every time.

## Where the code comes from

`rust/src/lz.rs` is copied unchanged from opar at 89e4cc3 (MIT OR Apache-2.0, texts in `rust/`).
`lz.blood` follows it. `cpp/main.cpp` includes lba2cc's GPL-2.0 `LZ.CPP` from a checkout at build
time; it is not copied here. No licence has been chosen for the rest.
