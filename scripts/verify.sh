#!/bin/sh
# Tests, lint, then every entry of both games against lba2cc's decoder, every picture, room and
# LBA2 model against its drawing code, every LBA2 animation against its moving code, and damaged archives against the Rust version. Run scripts/build.sh
# first. CASES is the damaged copies per archive.
set -eu
. "$(dirname "$0")/common.sh"
CASES=${CASES:-2000}
LBA1RE=${LBA1RE:-../lba1-re/tools}
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
games="$ASSETS/lba1-gog-dosbox $ASSETS/lba2-gog-dosbox"

tests() {
    "$BLOOD" test > "$tmp/t" || { cat "$tmp/t"; return 1; }
    tail -1 "$tmp/t"
    # 500 seeds, in four parts at once.
    jobs=
    for from in 0 125 250 375; do "$BLOOD" test --seeds $from:125 > "$tmp/t.$from" & jobs="$jobs $!:$from"; done
    for j in $jobs; do
        wait "${j%%:*}" || { cat "$tmp/t.${j#*:}"; return 1; }
        tail -1 "$tmp/t.${j#*:}"
    done
    "$BLOOD" check
    "$BLOOD" lint
}
entries() {
    for v in cpp rust blood; do ./build/hqr-$v dump "$@" > "$tmp/$v" & done; wait
    cmp "$tmp/cpp" "$tmp/rust"; cmp "$tmp/cpp" "$tmp/blood"
    echo "same: $(wc -c < "$tmp/blood" | tr -d ' ') bytes from $# archives, C++ = Rust = Blood"
}
pictures() {
    ./build/hqr-blood pictures $games > "$tmp/pb" 2> "$tmp/pnames" & ./build/hqr-cpp-sprites $games > "$tmp/pc" & wait
    cmp "$tmp/pc" "$tmp/pb"
    cat "$tmp/pnames"
    echo "same: every picture, pixel for pixel, as lba2cc draws it"
}
rooms() {
    ./build/hqr-blood rooms $games 2> "$tmp/rnames" | shasum -a 256 > "$tmp/rb" & ./build/hqr-cpp-rooms $games | shasum -a 256 > "$tmp/rc" & wait
    cmp "$tmp/rc" "$tmp/rb"
    cat "$tmp/rnames"
    grep -q "LBA2 rooms: 148 rooms" "$tmp/rnames"
    echo "same: every room, pixel for pixel, as lba2cc draws it"
}
models() {
    # lba2cc's side is the slow one, and is shared out over eight programs.
    ./build/hqr-blood models "$ASSETS/lba2-gog-dosbox" > "$tmp/mb" 2> "$tmp/names"
    sed 's/.*://' "$tmp/names" | tr ' ' '\n' | grep , > "$tmp/slots"
    part=$((($(wc -l < "$tmp/slots") + 7) / 8))
    split -l "$part" "$tmp/slots" "$tmp/slots."
    jobs=
    for f in "$tmp"/slots.*; do ./build/hqr-cpp-models "$ASSETS/lba2-gog-dosbox" $(cat "$f") > "$tmp/models.${f##*.}" & jobs="$jobs $!"; done
    for j in $jobs; do wait "$j"; done
    # cmp takes a minute for this much, so it only finds where a difference is.
    shasum -a 256 < "$tmp/mb" > "$tmp/mb.sum" & cat "$tmp"/models.* | shasum -a 256 > "$tmp/mc.sum"; wait
    cmp -s "$tmp/mb.sum" "$tmp/mc.sum" || { cat "$tmp"/models.* | cmp - "$tmp/mb"; return 1; }
    cut -d: -f1,2 "$tmp/names"
    grep -q "LBA2 models: 469" "$tmp/names"
    echo "same: 64 views of every LBA2 model, pixel for pixel, as lba2cc draws it"
}
moves() {
    ./build/hqr-blood moves "$ASSETS/lba2-gog-dosbox" > "$tmp/vb" 2> "$tmp/vnames" & ./build/hqr-cpp-moves "$ASSETS/lba2-gog-dosbox" > "$tmp/vc" & wait
    cmp "$tmp/vc" "$tmp/vb"
    grep -q "LBA2 moves: 2083 animations" "$tmp/vnames"
    echo "same: $(($(wc -c < "$tmp/vb"))) bytes of poses from every LBA2 animation, as lba2cc moves them"
}
isles() {
    # File name, and the slots of RESS.HQR with its waves and its shades.
    jobs=
    for a in CITADEL:11:27 DESERT:13:29 EMERAUDE:14:30 MOON:14:30 OTRINGAL:15:31 KNARTAS:19:35 PLATFORM:17:33 \
        MOSQUIBE:18:34 SOUSCELB:22:38 ILOTCX:20:36 ASCENCE:21:37 CELEBRAT:16:32 CELEBRA2:16:32 CITABAU:26:42; do
        n=${a%%:*}; l=${a##*:}; w=${a#*:}; w=${w%:*}
        ./build/hqr-blood isles "$n" 20 "$ASSETS/lba2-gog-dosbox" | ./build/hqr-cpp-isles "$ASSETS/lba2-gog-dosbox" "$n" "$w" "$l" > "$tmp/isle.$n" & jobs="$jobs $!"
    done
    for j in $jobs; do wait "$j"; done
    cat "$tmp"/isle.* | awk '{ v += $2; d += $6 } END { print "same: " v " views of " NR " islands, pixel for pixel, as lba2cc draws them"; exit d != 0 || NR != 14 || v != 1380 }'
}
hurt() { ./build/hqr-blood hurt-isles 1000 "$ASSETS/lba2-gog-dosbox"; }
old() {
    [ -d "$LBA1RE" ] || { echo "SKIPPED: LBA1 against its own program, no $LBA1RE"; return 0; }
    uv run -q --with unicorn==2.1.4 --with capstone python scripts/lba1.py build/hqr-blood "$ASSETS/lba1-gog-dosbox" "$LBA1RE"
}
damage() {
    # Small archives, so that many damaged copies fit in a few seconds.
    for f in lba1-gog-dosbox/INVOBJ lba1-gog-dosbox/MIDI_MI lba1-gog-dosbox/TEXT lba2-gog-dosbox/OBJFIX; do
        ./build/hqr-blood fuzz "$CASES" "$ASSETS/$f.HQR" > "$tmp/fb" & b=$!
        ./build/hqr-rust-checked fuzz "$CASES" "$ASSETS/$f.HQR" > "$tmp/fr" & r=$!
        wait "$b"; wait "$r"
        cmp "$tmp/fb" "$tmp/fr"
        echo "$f: $(cat "$tmp/fb")"
    done
}

# The parts don't depend on each other. The models keep every core busy, so they come after.
parts="tests entries pictures rooms moves isles hurt old damage"
for p in $parts; do (set -e; "$p" "$@") > "$tmp/$p.log" 2>&1 & echo $! > "$tmp/$p.pid"; done
failed=
for p in $parts; do
    wait "$(cat "$tmp/$p.pid")" || failed="$failed $p"
    cat "$tmp/$p.log"
done
[ -z "$failed" ] || { echo "failed:$failed" >&2; exit 1; }
models
