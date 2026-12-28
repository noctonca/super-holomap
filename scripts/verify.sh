#!/bin/sh
# Tests, lint, then every entry of both games against lba2cc's decoder, every picture, room and
# model that can be drawn against its drawing code, and damaged archives against the Rust version. Run scripts/build.sh
# first. CASES is the damaged copies per archive.
set -eu
. "$(dirname "$0")/common.sh"
CASES=${CASES:-2000}
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
"$BLOOD" test | tail -1
"$BLOOD" test --seeds 500 | tail -1
"$BLOOD" check
"$BLOOD" lint
for v in cpp rust blood; do ./build/hqr-$v dump "$@" > "$tmp/$v" & done; wait
cmp "$tmp/cpp" "$tmp/rust"; cmp "$tmp/cpp" "$tmp/blood"
echo "same: $(wc -c < "$tmp/blood" | tr -d ' ') bytes from $# archives, C++ = Rust = Blood"
games="$ASSETS/lba1-gog-dosbox $ASSETS/lba2-gog-dosbox"
./build/hqr-blood pictures $games > "$tmp/pb" 2> "$tmp/names" & ./build/hqr-cpp-sprites $games > "$tmp/pc" & wait
cmp "$tmp/pc" "$tmp/pb"
cat "$tmp/names"
echo "same: every picture, pixel for pixel, as lba2cc draws it"
./build/hqr-blood rooms $games 2> "$tmp/names" | shasum -a 256 > "$tmp/rb" & ./build/hqr-cpp-rooms $games | shasum -a 256 > "$tmp/rc" & wait
cmp "$tmp/rc" "$tmp/rb"
cat "$tmp/names"
grep -q "LBA2 rooms: 148 rooms" "$tmp/names"
echo "same: every room, pixel for pixel, as lba2cc draws it"
# lba2cc's side is the slow one, and is shared out over four programs.
./build/hqr-blood models "$ASSETS/lba2-gog-dosbox" > "$tmp/mb" 2> "$tmp/names"
sed 's/.*://' "$tmp/names" | tr ' ' '\n' | grep , > "$tmp/slots"
part=$((($(wc -l < "$tmp/slots") + 3) / 4))
split -l "$part" "$tmp/slots" "$tmp/slots."
jobs=
for f in "$tmp"/slots.*; do ./build/hqr-cpp-models "$ASSETS/lba2-gog-dosbox" $(cat "$f") > "$tmp/models.${f##*.}" & jobs="$jobs $!"; done
for j in $jobs; do wait "$j"; done
cat "$tmp"/models.* | cmp - "$tmp/mb"
cut -d: -f1,2 "$tmp/names"
grep -q "LBA2 models: 62 of 469" "$tmp/names"
echo "same: 64 views of each model that can be drawn, pixel for pixel, as lba2cc draws it"
# Small archives, so that many damaged copies fit in a few seconds.
for f in lba1-gog-dosbox/INVOBJ lba1-gog-dosbox/MIDI_MI lba1-gog-dosbox/TEXT lba2-gog-dosbox/OBJFIX; do
    ./build/hqr-blood fuzz "$CASES" "$ASSETS/$f.HQR" > "$tmp/b" & b=$!
    ./build/hqr-rust-checked fuzz "$CASES" "$ASSETS/$f.HQR" > "$tmp/r" & r=$!
    wait $b; wait $r
    cmp "$tmp/b" "$tmp/r"
    echo "$f: $(cat "$tmp/b")"
done
