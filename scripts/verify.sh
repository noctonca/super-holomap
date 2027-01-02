#!/bin/sh
# Tests, lint, then every entry of both games against lba2cc's decoder, every picture, room and
# LBA2 model against its drawing code, every LBA2 animation against its moving code, every sound against flade and lba2cc, every film
# against flade, and damaged archives against the Rust version. Run scripts/build.sh
# first. CASES is the damaged copies per archive. ONLY="isles walks" checks just those parts.
# CLOSED=1 leaves out what crashes or hangs in a sandbox: LBA1's own program in Unicorn, the graphics card and the speaker.
set -eu
# A program that stops with an error fails its part, also in front of a pipe.
set -o pipefail
. "$(dirname "$0")/common.sh"
CASES=${CASES:-2000}
LBA1RE=${LBA1RE:-../lba1-re/tools}
LBA1SRC=${LBA1SRC:-../lba1-classic}
LBA2CC=${LBA2CC:-../lba2-classic-community}
[ -z "${CLOSED:-}" ] || LBA1RE=/nowhere
tmp=$(mktemp -d "${TMPDIR:-/tmp}/holomap.XXXXXX"); trap 'rm -rf "$tmp"' EXIT
games="$ASSETS/lba1-gog-dosbox $ASSETS/lba2-gog-dosbox"

tests() {
    "$BLOOD" test ${CLOSED:+--skip-tag speaker} > "$tmp/t" || { cat "$tmp/t"; return 1; }
    tail -1 "$tmp/t"
    "$BLOOD" check
    "$BLOOD" lint
}
seeds() {
    # 500 seeds, in four parts at once.
    jobs=
    for from in 0 125 250 375; do "$BLOOD" test --seeds $from:125 > "$tmp/t.$from" & jobs="$jobs $!:$from"; done
    for j in $jobs; do
        wait "${j%%:*}" || { cat "$tmp/t.${j#*:}"; return 1; }
        tail -1 "$tmp/t.${j#*:}"
    done
}
entries() {
    ./build/hqr-cpp dump "$@" > "$tmp/cpp" & c=$!
    ./build/hqr-rust dump "$@" > "$tmp/rust" & r=$!
    ./build/hqr-blood dump "$@" > "$tmp/blood"
    wait $c; wait $r
    cmp "$tmp/cpp" "$tmp/rust"; cmp "$tmp/cpp" "$tmp/blood"
    echo "same: $(wc -c < "$tmp/blood" | tr -d ' ') bytes from $# archives, C++ = Rust = Blood"
}
pictures() {
    ./build/hqr-blood pictures $games > "$tmp/pb" 2> "$tmp/pnames" & ./build/hqr-cpp-sprites $games > "$tmp/pc"
    wait $!
    cmp "$tmp/pc" "$tmp/pb"
    cat "$tmp/pnames"
    echo "same: every picture, pixel for pixel, as lba2cc draws it"
}
rooms() {
    ./build/hqr-blood rooms $games 2> "$tmp/rnames" | shasum -a 256 > "$tmp/rb" & ./build/hqr-cpp-rooms $games | shasum -a 256 > "$tmp/rc"
    wait $!
    cmp "$tmp/rc" "$tmp/rb"
    cat "$tmp/rnames"
    grep -q "LBA1 rooms: 120 rooms" "$tmp/rnames"
    grep -q "LBA2 rooms: 148 rooms" "$tmp/rnames"
    echo "same: every room, pixel for pixel, as lba2cc draws it"
}
models() {
    drawn models BODY 8 469
    echo "same: 64 views of every LBA2 model, pixel for pixel, as lba2cc draws it"
}
objects() {
    drawn objects OBJFIX 4 99
    echo "same: 64 views of every LBA2 object, pixel for pixel, as lba2cc draws it"
}
# What `hqr-blood KIND` draws and lba2cc draws of FILE, which holds COUNT.
drawn() {
    # lba2cc's side is the slow one, and is shared out over PROGRAMS programs.
    at=$tmp/$1; programs=$3
    mkdir "$at"
    ./build/hqr-blood "$1" "$ASSETS/lba2-gog-dosbox" > "$at/blood" 2> "$at/names" || { tail -5 "$at/names"; df -h "$tmp" | tail -1; return 1; }
    sed 's/.*://' "$at/names" | tr ' ' '\n' | grep , > "$at/slots"
    split -l $((($(wc -l < "$at/slots") + programs - 1) / programs)) "$at/slots" "$at/slots."
    jobs=
    for f in "$at"/slots.*; do ./build/hqr-cpp-models "$ASSETS/lba2-gog-dosbox" "$2" $(cat "$f") > "$at/drawn.${f##*.}" & jobs="$jobs $!"; done
    for j in $jobs; do wait "$j"; done
    # cmp takes a minute for this much, so it only finds where a difference is.
    shasum -a 256 < "$at/blood" > "$at/sum.blood" & cat "$at"/drawn.* | shasum -a 256 > "$at/sum.cpp"
    wait $!
    cmp -s "$at/sum.blood" "$at/sum.cpp" || { cat "$at"/drawn.* | cmp - "$at/blood"; return 1; }
    cut -d: -f1,2 "$at/names"
    grep -q "LBA2 $1: $4" "$at/names"
}
screens() {
    ./build/hqr-blood screens $games > "$tmp/screens.blood" 2> "$tmp/screens.names" & ./build/hqr-cpp-screens $games > "$tmp/screens.cpp"
    wait $!
    cmp "$tmp/screens.cpp" "$tmp/screens.blood"
    cat "$tmp/screens.names"
    grep -q "LBA1 screens: 9 " "$tmp/screens.names" && grep -q "LBA2 screens: 39 " "$tmp/screens.names"
    echo "same: every full-screen picture and its palette, as the games' code shows it"
}
moves() {
    ./build/hqr-blood moves "$ASSETS/lba2-gog-dosbox" > "$tmp/vb" 2> "$tmp/vnames" & ./build/hqr-cpp-moves "$ASSETS/lba2-gog-dosbox" > "$tmp/vc"
    wait $!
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
    cat "$tmp"/isle.* | awk '{ v += $2; d += $6; t += $11 } END { print "same: " v " views of " NR " islands, pixel for pixel, as lba2cc draws them, " t " of them through what hides somebody"; exit d != 0 || NR != 14 || v != 4140 || t < 500 }'
}
holomap() {
    l1="$ASSETS/lba1-gog-dosbox"; l2="$ASSETS/lba2-gog-dosbox"
    (./build/hqr-blood holomap "$l2" && ./build/hqr-blood old-holomap "$l1" && ./build/hqr-blood texts "$l1/TEXT.HQR" 1 &&
        ./build/hqr-blood texts "$l2/TEXT.HQR" 2) > "$tmp/hb" 2> "$tmp/hnames" & b=$!
    (./build/hqr-cpp-holomap "$l2" && ./build/hqr-cpp-holomap "$l1" old && ./build/hqr-cpp-holomap "$l1/TEXT.HQR" 1 &&
        ./build/hqr-cpp-holomap "$l2/TEXT.HQR" 2) > "$tmp/hc" & c=$!
    wait "$b" || { cat "$tmp/hnames"; return 1; }
    wait "$c"
    cmp "$tmp/hc" "$tmp/hb"
    cat "$tmp/hnames"
    grep -q "LBA2 holomap: 305 places.* 240 globes, 13 plans" "$tmp/hnames"
    grep -q "LBA1 holomap: 150 places.* 100 journeys" "$tmp/hnames"
    echo "same: the holomap's numbers, 240 globes and 104 plans pixel for pixel, and every text, as the games' sources have them"
    ./build/hqr-blood hurt-holomap 2000 "$l2"
}
roam() {
    ./build/hqr-blood roam "$ASSETS/lba2-gog-dosbox" > "$tmp/rb" 2> "$tmp/rnames" & b=$!
    ./build/hqr-cpp-holomap "$ASSETS/lba2-gog-dosbox" roam > "$tmp/rc" & c=$!
    wait "$b" || { cat "$tmp/rnames"; return 1; }
    wait "$c"
    cmp "$tmp/rc" "$tmp/rb"
    grep "200 turns, 600 frames .* 888 steps .* 124 frames" "$tmp/rnames"
    echo "same: how the holomap turns, chooses a place, frames it and opens a plan, as the game's source has it"
}
hurt() { ./build/hqr-blood hurt-isles 1000 "$ASSETS/lba2-gog-dosbox"; }
old() {
    [ -d "$LBA1RE" ] || { echo "SKIPPED: LBA1 against its own program, no $LBA1RE"; return 0; }
    uv run -q --with unicorn==2.1.4 --with capstone python scripts/lba1.py build/hqr-blood "$ASSETS/lba1-gog-dosbox" "$LBA1RE"
}
old_globe() {
    [ -d "$LBA1RE" ] || { echo "SKIPPED: LBA1's holomap against its own program, no $LBA1RE"; return 0; }
    uv run -q --with unicorn==2.1.4 --with capstone python scripts/lba1_globe.py build/hqr-blood "$ASSETS/lba1-gog-dosbox" "$LBA1RE"
}
sounds() {
    # LBA2's voices as files; those on the older GOG release's image are looked at in `lines`.
    voices=
    for d in "$ASSETS/lba1-gog-dosbox/VOX" "${VOICES:-$ASSETS/lba2-gog-classic/Common/VOX}"; do
        if [ -f "$d/EN_GAM.VOX" ]; then voices="$voices $d/*.VOX"; else echo "SKIPPED: voices, none in $d"; fi
    done
    set -- "$ASSETS/lba1-gog-dosbox/SAMPLES.HQR" "$ASSETS/lba2-gog-dosbox/SAMPLES.HQR" $voices
    (./build/hqr-blood sounds "$@" 2> "$tmp/snames.blood" || echo failed) | shasum -a 256 > "$tmp/s.blood" &
    (./build/hqr-cpp-sounds "$@" || echo stopped) | shasum -a 256 > "$tmp/s.cpp"
    wait $!
    cmp "$tmp/s.cpp" "$tmp/s.blood"
    awk '{ n += $2; s += $4 } END { printf "same: %d sounds and voices, %d seconds, sample for sample, as flade and lba2cc decode them\n", n, s }' "$tmp/snames.blood"
    [ "$(grep -c ' sounds, ' "$tmp/snames.blood")" = $# ]
}
scenes() {
    ./build/hqr-c-scenes1 "$ASSETS/lba1-gog-dosbox" > "$tmp/scenes.1c" & c=$!
    ./build/hqr-cpp-scenes "$ASSETS/lba2-gog-dosbox" > "$tmp/scenes.2c" & d=$!
    for g in 1 2; do ./build/hqr-blood scenes "$ASSETS/lba$g-gog-dosbox" > "$tmp/scenes.${g}b" 2> "$tmp/scenes.$g"; done
    wait $c; wait $d
    for g in 1 2; do cmp "$tmp/scenes.${g}c" "$tmp/scenes.${g}b"; cat "$tmp/scenes.$g"; done
    grep -q "LBA1: 120 scenes, 1118 actors" "$tmp/scenes.1"
    grep -q "LBA2: 222 scenes, 2893 actors" "$tmp/scenes.2"
    echo "same: every scene, number for number, as the games' own loaders read and start it"
    for g in 1 2; do ./build/hqr-blood hurt-scenes 100 "$ASSETS/lba$g-gog-dosbox"; done
}
scripts() {
    ./build/hqr-c-scripts1 "$ASSETS/lba1-gog-dosbox" > "$tmp/scripts.1c" & old=$!
    ./build/hqr-cpp-scripts "$ASSETS/lba2-gog-dosbox" > "$tmp/scripts.2c" & new=$!
    for g in 1 2; do ./build/hqr-blood scripts "$ASSETS/lba$g-gog-dosbox" > "$tmp/scripts.${g}b" 2> "$tmp/scripts.$g"; done
    wait $old; wait $new
    for g in 1 2; do cmp "$tmp/scripts.${g}c" "$tmp/scripts.${g}b"; cat "$tmp/scripts.$g"; done
    grep -q "LBA1: 1238 people and things with 17982 orders in their tracks and 31488 in" "$tmp/scripts.1"
    grep -q "LBA2: 3115 people and things with 58582 orders in their tracks and 92442 in" "$tmp/scripts.2"
    echo "same: where every order of every script ends and goes on, as the games' own code goes through them"
    for g in 1 2; do ./build/hqr-blood hurt-scripts 100 "$ASSETS/lba$g-gog-dosbox"; done
}
lines() {
    # Which voice each text of an island has: by both games' own code, and by what the panel of a room and the sheet of voices go by.
    for of in "1 lba1-gog-dosbox 871" "2 lba2-gog-classic/Common 1182"; do
        set -- $of
        [ -d "$ASSETS/$2/VOX" ] || { echo "SKIPPED: the voices of LBA$1's texts, no $ASSETS/$2/VOX"; continue; }
        ./build/hqr-cpp-lines "$ASSETS/$2" "$1" > "$tmp/lines.c"
        ./build/hqr-blood lines "$ASSETS/$2" > "$tmp/lines.b" 2> "$tmp/lines.$1"
        cmp "$tmp/lines.c" "$tmp/lines.b"
        [ "$(wc -l < "$tmp/lines.b")" -eq "$3" ]
        cat "$tmp/lines.$1"
        if [ -f build/page/viewer.wasm ]; then node scripts/page_test.mjs --lines "$ASSETS/$2"; else echo "SKIPPED: the lines on the web page, not built"; fi
        echo "same: where the voice of each of LBA$1's $3 texts starts in its file, as the game's own code finds it"
    done
    # GOG's older LBA2 has the same voices, but on its CD's image.
    if [ -f "$ASSETS/lba2-gog-dosbox/LBA2.GOG" ] && [ -f "$tmp/lines.2" ]; then
        ./build/hqr-blood lines "$ASSETS/lba2-gog-dosbox" > "$tmp/lines.cd" 2> "$tmp/lines.3" & cd=$!
        if [ -f build/page/viewer.wasm ]; then node scripts/page_test.mjs --lines "$ASSETS/lba2-gog-dosbox"; fi
        wait "$cd"
        cmp "$tmp/lines.b" "$tmp/lines.cd"
        cmp "$tmp/lines.2" "$tmp/lines.3"
        echo "same: LBA2's voices from the CD's image and from the newer release's folder"
    else echo "SKIPPED: voices on a CD's image, no $ASSETS/lba2-gog-dosbox/LBA2.GOG"; fi
    [ ! -f "$tmp/lines.1" ] || grep -q "1697 times something is said, 758 different texts; 1695 times with a voice" "$tmp/lines.1"
    [ ! -f "$tmp/lines.2" ] || grep -q "2535 times something is said, 1111 different texts; 2530 times with a voice" "$tmp/lines.2"
}
people() {
    ./build/hqr-blood people "$ASSETS/lba2-gog-dosbox" 2> "$tmp/people.2" | shasum -a 256 > "$tmp/people.b" & ./build/hqr-cpp-people "$ASSETS/lba2-gog-dosbox" | shasum -a 256 > "$tmp/people.c"
    wait $!
    cat "$tmp/people.2"
    cmp "$tmp/people.c" "$tmp/people.b"
    grep -q "LBA2: 148 rooms with 1413 people" "$tmp/people.2"
    echo "same: every room of LBA2 with everybody in it, pixel for pixel, as lba2cc draws it"
    [ -f "$LBA1RE/l1render.py" ] && command -v uv > /dev/null || { echo "SKIPPED: LBA1's rooms with their people, no lba1-re or uv"; return 0; }
    # Every fifth room; all of them with 1, in about 20 s.
    uv run -q --with unicorn==2.1.4 --with capstone python scripts/people1.py build/hqr-blood "$ASSETS/lba1-gog-dosbox" "$LBA1RE" "${PEOPLE_EVERY:-5}"
}
outdoors() {
    ./build/hqr-blood outdoors "${OUTDOORS_VIEWS:-25}" "$ASSETS/lba2-gog-dosbox" 2> "$tmp/out.2" | ./build/hqr-cpp-outdoors "$ASSETS/lba2-gog-dosbox" > "$tmp/out.c"
    cat "$tmp/out.2" "$tmp/out.c"
    grep -q "views of scenes outdoors with 664 people" "$tmp/out.2"
    echo "same: LBA2's 74 scenes outdoors with everybody in them, pixel for pixel, as lba2cc draws them"
    ./build/hqr-cpp-outdoors "$ASSETS/lba2-gog-dosbox" walks | shasum -a 256 > "$tmp/strolls.c" & c=$!
    ./build/hqr-blood walks "$ASSETS/lba2-gog-dosbox" outdoors 2> "$tmp/strolls.2" | shasum -a 256 > "$tmp/strolls.b"
    wait "$c"
    cat "$tmp/strolls.2"
    cmp "$tmp/strolls.c" "$tmp/strolls.b"
    grep -q "LBA2: 7429 walks of a minute outdoors" "$tmp/strolls.2"
    echo "same: where everybody in those scenes is at each step over the land, how they turn and stand, and at which order, as with lba2cc's code"
}
walks() {
    ./build/hqr-cpp-walks "$ASSETS/lba2-gog-dosbox" | shasum -a 256 > "$tmp/walks.c" & c=$!
    ./build/hqr-blood walks "$ASSETS/lba2-gog-dosbox" 2> "$tmp/walks.2" | shasum -a 256 > "$tmp/walks.b"
    wait "$c"
    cat "$tmp/walks.2"
    cmp "$tmp/walks.c" "$tmp/walks.b"
    grep -q "LBA2: 9498 walks of a minute" "$tmp/walks.2"
    echo "same: where everybody in LBA2's rooms is at each step, how they turn and stand, and at which order, as with lba2cc's code"
    ./build/hqr-cpp-walks "$ASSETS/lba2-gog-dosbox" pictures > "$tmp/walked.c" & c=$!
    ./build/hqr-blood walked "$ASSETS/lba2-gog-dosbox" > "$tmp/walked.b"
    wait "$c"
    cmp "$tmp/walked.c" "$tmp/walked.b"
    echo "same: every room of LBA2 after 4 seconds of that, pixel for pixel, and as it was at the start once they are put back"
    ./build/hqr-blood walked "$ASSETS/lba1-gog-dosbox"
    [ -f "$LBA1RE/l1render.py" ] && command -v uv > /dev/null || { echo "SKIPPED: LBA1's people on their tracks, no lba1-re or uv"; return 0; }
    # Every fifteenth room; all of them with 1, in about a minute.
    uv run -q --with unicorn==2.1.4 --with capstone python scripts/walks1.py build/hqr-blood "$ASSETS/lba1-gog-dosbox" "$LBA1RE" "${WALKS_EVERY:-15}"
}
plots() {
    # Every scene goes on 1000 times by dice, which has to do nothing that wasn't foreseen.
    for g in lba1-gog-dosbox lba2-gog-dosbox lba1-demo lba2-demo; do ./build/hqr-blood plots "$ASSETS/$g" 1000 2> "$tmp/$g" & echo $! > "$tmp/$g.id"; done
    for g in lba1-gog-dosbox lba2-gog-dosbox lba1-demo lba2-demo; do wait "$(cat "$tmp/$g.id")" || { cat "$tmp/$g"; return 1; }; cat "$tmp/$g"; done
}
lives() {
    # Every third room; all of them with 1, in about 15 s.
    ./build/hqr-cpp-lives "$ASSETS/lba2-gog-dosbox" "${LIVES_EVERY:-3}" | shasum -a 256 > "$tmp/lives.c" & c=$!
    ./build/hqr-blood lives "$ASSETS/lba2-gog-dosbox" "${LIVES_EVERY:-3}" 2> "$tmp/lives.2" | shasum -a 256 > "$tmp/lives.b"
    wait "$c"
    cat "$tmp/lives.2"
    cmp "$tmp/lives.c" "$tmp/lives.b"
    grep -q "LBA2: [0-9]* minutes of life in [1-9]" "$tmp/lives.2"
    echo "same: what everybody in those rooms does, asks and says at each step, and every variable, as with lba2cc's code"
    # The same outdoors, by the land's code.
    ./build/hqr-cpp-lives-outdoors "$ASSETS/lba2-gog-dosbox" "${LIVES_EVERY:-3}" | shasum -a 256 > "$tmp/lives.c" & c=$!
    ./build/hqr-blood lives "$ASSETS/lba2-gog-dosbox" "${LIVES_EVERY:-3}" outdoors 2> "$tmp/lives.2" | shasum -a 256 > "$tmp/lives.b"
    wait "$c"
    cat "$tmp/lives.2"
    cmp "$tmp/lives.c" "$tmp/lives.b"
    grep -q "LBA2: [0-9]* minutes of life in [1-9][0-9]* scenes outdoors" "$tmp/lives.2"
    echo "same: that in those scenes outdoors"
    if [ -f build/page/viewer.wasm ]; then node scripts/page_test.mjs --lives "$ASSETS/lba2-gog-dosbox"; else echo "SKIPPED: who lives in a room on the web page, not built"; fi
}
lives1() {
    if [ -f build/page/viewer.wasm ]; then node scripts/page_test.mjs --lives "$ASSETS/lba1-gog-dosbox"; fi
    [ -f "$LBA1RE/l1render.py" ] && command -v uv > /dev/null || { echo "SKIPPED: how LBA1's people live, no lba1-re or uv"; return 0; }
    # Every 22nd room; all of them with 1, in about five minutes.
    uv run -q --with unicorn==2.1.4 --with capstone python scripts/lives1.py build/hqr-blood "$ASSETS/lba1-gog-dosbox" "$LBA1RE" "${LIVES1_EVERY:-22}"
}
credits() {
    ./build/hqr-blood credits "$ASSETS/lba2-gog-dosbox" 1 2> /dev/null | ./build/hqr-cpp-credits "$ASSETS/lba2-gog-dosbox"
    [ -f "$LBA1RE/l1render.py" ] && command -v uv > /dev/null || { echo "SKIPPED: LBA1's credits, no lba1-re or uv"; return 0; }
    uv run -q --with unicorn==2.1.4 --with capstone python scripts/credits1.py build/hqr-blood "$ASSETS/lba1-gog-dosbox" "$LBA1RE"
}
old_films() {
    disc=$ASSETS/lba1-gog-dosbox/LBA.DOT
    for v in "hqr-blood films" hqr-cpp-films; do ./build/$v "$disc" | LC_ALL=C sort > "$tmp/disc.${v%% *}"; done
    cmp "$tmp/disc.hqr-cpp-films" "$tmp/disc.hqr-blood"
    set -- $(sed -n 's|^/LBA/FLA/\(.*\.FLA\) .*|\1|p' "$tmp/disc.hqr-cpp-films")
    ./build/hqr-blood films "$disc" "$@" > "$tmp/fla.blood" & b=$!
    ./build/hqr-cpp-films "$disc" "$@" > "$tmp/fla.cpp"
    wait "$b"
    cmp "$tmp/fla.cpp" "$tmp/fla.blood"
    echo "same: $(grep -c '^[0-9]' "$tmp/fla.blood") frames of $# LBA1 films, with their colours and cues, and $(grep -c ^sample "$tmp/disc.hqr-blood") sounds, as flade and the game's code have them"
    [ $# = 23 ]
}
films() {
    video=$ASSETS/lba2-gog-classic/Common/VIDEO/VIDEO.HQR
    [ -f "$video" ] || { echo "SKIPPED: LBA2's films, no $video"; return 0; }
    [ "$(./build/reel names "$ASSETS/lba2-gog-dosbox/RESS.HQR" | wc -l)" -eq 34 ]
    for v in "reel frames" hqr-cpp-smacker; do
        # Shared out so that the four take about as long; film 16 is the longest by far.
        jobs=
        for part in "16 13 18" "11 27 0 17 21" "2 25 7 8 20 10 1 29 4 31 15 28 30" "3 5 6 9 12 14 19 22 23 24 26 32 33"; do
            ./build/$v "$video" $part > "$tmp/smk.${v%% *}.${part%% *}" & jobs="$jobs $!"
        done
        for j in $jobs; do wait "$j"; done
    done
    for part in 16 11 2 3; do cmp "$tmp/smk.hqr-cpp-smacker.$part" "$tmp/smk.reel.$part"; done
    echo "same: $(cat "$tmp"/smk.reel.* | grep -c '^[0-9]') frames of $(cat "$tmp"/smk.reel.* | grep -c '^film') LBA2 films, with their colours and sound, as flade's older libsmacker has them"
    [ "$(cat "$tmp"/smk.reel.* | grep -c '^film')" = 34 ]
    # What the library says about them on stderr is long.
    ./build/reel hurt 0 1000 "$video" 18 2> /dev/null
}
player() {
    # All of LBA1's, and of LBA2's the longest, which has a voice, and a few more, off the CD's image. Nothing is played aloud.
    video=$ASSETS/lba2-gog-classic/Common/VIDEO/VIDEO.HQR; one=$ASSETS/lba1-gog-dosbox; two=$ASSETS/lba2-gog-dosbox
    at=$tmp/player; mkdir "$at"
    if [ -f "$video" ]; then
        ./build/reel play 2 "$two" "$at" INTRO > "$at/blood.intro" 2> "$at/times.intro" & a=$!
        ./build/reel play 2 "$two" "$at" BALDINO SENDELL LUNES1 > "$at/blood.rest" 2> "$at/times.rest" & b=$!
        ./build/hqr-cpp-player2 "$video" "$at" 16 INTRO 2 BALDINO 26 SENDELL 17 LUNES1 > "$at/cpp" 2> /dev/null & c=$!
    else echo "SKIPPED: playing LBA2's films, no $video"; fi
    ./build/reel play 1 "$one" "$at" > "$at/blood.1" 2> "$at/times.1"
    set -- $(sed -n 's/^film \([^ ]*\) .*/\1/p' "$at/blood.1")
    ./build/hqr-c-player1 "$one/LBA.DOT" "$at" "$@" > "$at/c"
    # A picture that is the same as before isn't seen to come.
    changes='/^film/ { if (n++) print "until", l; print $1, $2; l = $3; a = b = ""; next }
        $2 != a || $3 != b { print } { a = $2; b = $3 } END { print "until", l }'
    awk "$changes" "$at/blood.1" | cmp "$at/c" -
    [ $# = 23 ]
    echo "same: $(grep -c '^[0-9]' "$at/c") changes on the screen in $# LBA1 films, to the thousandth of a second, as the game's own loop and fades make them"
    python3 scripts/lba1flute.py build/music "$one" "$at" "$at" "$@"
    if command -v uv > /dev/null && [ -f "$LBA1RE/hqr.py" ]; then
        uv run -q --with unicorn==2.1.4 python scripts/lba1films.py "$one" "$LBA1RE" "$at" "$at" "$@"
    else echo "SKIPPED: the sound of LBA1's films, no uv or no tools (LBA1RE)"; fi
    if [ -f "$video" ]; then
        for j in "$a" "$b" "$c"; do wait "$j"; done
        cat "$at/blood.intro" "$at/blood.rest" | awk "$changes" > "$at/blood"
        # In the order of their names, as both have them in another.
        for f in blood cpp; do awk '/^film/ { n = $2 } { print n, $0 }' "$at/$f" | sort -s -k 1,1 > "$at/$f.sorted"; done
        cmp "$at/cpp.sorted" "$at/blood.sorted"
        for f in INTRO BALDINO SENDELL LUNES1; do tail -c +45 "$at/$f.wav" | cmp "$at/$f.raw" -; done
        echo "same: $(grep -c '^[0-9]' "$at/cpp") changes on the screen in 4 LBA2 films, and their sound, sample for sample, as lba2cc mixes it"
    fi
    sed -n 's/^\(INTROD*\): /\1: /p' "$at"/times.*
}
page() {
    [ -f build/page/viewer.wasm ] || { echo "SKIPPED: the web page, not built"; return 0; }
    node scripts/page_test.mjs $games
    node scripts/keep_test.mjs "$ASSETS/lba2-gog-dosbox" "$ASSETS/lba1-gog-dosbox" "$ASSETS/lba2-gog-classic" | grep -v '^open'
}
page_music() {
    [ -f build/page/tunes.wasm ] || { echo "SKIPPED: the web page's music, not built"; return 0; }
    # LBA1's takes the longer, as notes are made into sound three times.
    node scripts/page_test.mjs --music "$ASSETS/lba1-gog-dosbox" & one=$!
    node scripts/page_test.mjs --music "$ASSETS/lba2-gog-dosbox"
    wait "$one"
}
copies() {
    # A game that is installed, with its CD's image in a folder beside it, has the same films, music and voices as with both in one.
    # LBA1's voices are beside the game in this release, and LBA2's are on the CD.
    for g in lba1 lba2; do
        from=$(cd "$ASSETS/$g-gog-dosbox" && pwd); apart="$tmp/$g"
        mkdir -p "$apart/game" "$apart/cd"
        for f in "$from"/*; do
            case ${f##*/} in
                *.DOT|*.GOG|*.OGG|LBA.DAT|LBA2.DAT) ln -s "$f" "$apart/cd/";;
                *) ln -s "$f" "$apart/game/";;
            esac
        done
        jobs=
        for set in Films Voices Music; do
            ./build/viewer --shot "$tmp/$g.$set.whole.png" $set 1 "$from" & jobs="$jobs $!"
            ./build/viewer --shot "$tmp/$g.$set.apart.png" $set 1 "$apart" & jobs="$jobs $!"
        done
        for j in $jobs; do wait "$j"; done
        for set in Films Voices Music; do cmp "$tmp/$g.$set.whole.png" "$tmp/$g.$set.apart.png"; done
        echo "same: the films, voices and music of $g, with its CD in another folder"
        if [ -f build/page/viewer.wasm ]; then node scripts/page_test.mjs --copies "$from" "$apart"; fi
    done
    # A demo's holomap lacks planets, and nothing is wrong with it.
    for of in "1 Rooms 0, 1, 119" "2 Islands 42, 43, 44, 45, 46, 47, 48, 49, 50, 94, 125, 183, 184"; do
        g=${of%% *}; own=${of#* }; set=${own%% *}; own=${own#* }
        [ -d "$ASSETS/lba$g-demo" ] || continue
        ./build/viewer --shot "$tmp/demo.png" $set 0 "$ASSETS/lba$g-demo" 2> "$tmp/said"
        grep -q "isn't complete" "$tmp/said"
        python3 scripts/try_mcp.py build/super-holomap-mcp "$ASSETS/lba$g-demo" games '{}' > "$tmp/said"
        grep -q "This is a demo. Only scenes $own are in it" "$tmp/said"
        echo "same: LBA$g's demo opens without a holomap, and is known to be one"
    done
    for g in lba1-gog-dosbox lba2-gog-dosbox; do
        [ -d "$ASSETS/$g" ] || continue
        python3 scripts/try_mcp.py build/super-holomap-mcp "$ASSETS/$g" games '{}' > "$tmp/said"
        if grep -q "This is a demo" "$tmp/said"; then echo "DIFFERENT: $g is said to be a demo"; return 1; fi
    done
    # A folder that nobody may look into is no reason not to open the game beside it.
    mkdir -p "$tmp/shut/closed"; ln -s "$(cd "$ASSETS/lba1-gog-dosbox" && pwd)" "$tmp/shut/game"
    chmod 000 "$tmp/shut/closed"
    ./build/viewer --shot "$tmp/shut.png" Models 1 "$tmp/shut" && shut=0 || shut=1
    chmod 700 "$tmp/shut/closed"
    [ $shut = 0 ]
    echo "same: a folder that can't be read is passed over"
}
music() {
    for of in "1 lba1-gog-dosbox/LBA.DOT" "2 lba2-gog-dosbox/LBA2.OGG" "2 lba2-gog-classic/Common/Music/track1.ogg"; do
        at=$ASSETS/${of#* }
        [ -f "$at" ] || { echo "SKIPPED: music, no $at"; continue; }
        case $at in */Music/*) at=${at%/Music/*};; *) at=${at%/*};; esac
        out=$tmp/pieces.$(echo "${of#* }" | cut -d/ -f1)
        # LBA1's CD; its other pieces are the part `midi`.
        case $of in 1*) set -- 1 2 3 4 5 6 7 8 9;; *) set --;; esac
        ./build/music samples "${of%% *}" "$at" "$@" > "$out" & a=$!
        # The older release of LBA2 has every way that a piece is kept but the CD's.
        case $at in *lba2-gog-dosbox) ./build/music jumps 2 "$at" > "$tmp/pieces.jumps";; esac
        wait "$a"
        ./build/hqr-cpp-music "${of%% *}" "$at" "$out"
    done
    if [ -f "$tmp/pieces.jumps" ]; then
        [ "$(grep -c "60 jumps" "$tmp/pieces.jumps")" = 25 ]
        echo "same: 60 jumps in each of LBA2's 25 pieces give the sound that is there"
    fi
    cd=$ASSETS/lba1-cd/cd
    if [ -d "$cd" ] && [ -f "$tmp/pieces.lba1-gog-dosbox" ]; then
        ./build/music samples 1 "$cd" > "$tmp/pieces.cd"
        ./build/hqr-cpp-music same "$tmp/pieces.lba1-gog-dosbox" "$tmp/pieces.cd"
    else echo "SKIPPED: LBA1's CD, no $cd"; fi
    hurt=$ASSETS/lba2-gog-classic/Common/Music/LOGADPCM.ogg
    if [ -f "$hurt" ]; then ./build/music hurt 500 "$hurt"; fi
    rm -f "$tmp"/pieces.*
}
midi() {
    # What the sound chip is told, against the game's own driver for it.
    at=$ASSETS/lba1-gog-dosbox
    for f in MIDI_SB.HQR SAMPLE.OPL A32SP2FM.DLL; do [ -f "$at/$f" ] || { echo "SKIPPED: LBA1's MIDI music, no $at/$f"; return 0; }; done
    uv run -q --with unicorn==2.1.4 python scripts/lba1fm.py build/hqr-blood build/music "$at" "$tmp"
    # And what the chip makes of that, against Nuked OPL3: every piece but copies of others, and writes to any register.
    # Without its CD all of LBA1's music is MIDI. In a long one of those and four short ones, jumps.
    mkdir "$tmp/no_cd"
    here=$(cd "$at" && pwd)
    ln -s "$here/MIDI_SB.HQR" "$here/SAMPLE.OPL" "$tmp/no_cd/"
    pieces=$(cd "$tmp" && cksum [0-9]*.xmi | sort -k 3 | awk '!seen[$1]++ { sub(/.xmi/, "", $3); print $3 }')
    ls -S $(for i in $pieces; do echo "$tmp/$i.xmi"; done) | sed 's/.*\///; s/.xmi//' > "$tmp/work"
    printf 'made 1\nmade 11\nmade 21\nmade 31\njump 1\njump 13\njump 22\njump 28\njump 31\n' >> "$tmp/work"
    MIDI_AT=$at MIDI_TMP=$tmp xargs -P 8 -L 1 sh -c 'set -e
        to=$MIDI_TMP/$(echo "$*" | tr " " _)
        case $1 in
            jump) ./build/music jumps 1 "$MIDI_TMP/no_cd" "$2" > "$to.jumps"; exit;;
            made) ./build/hqr-c-opl3 random "$2" 10 > "$to.log";;
            *) ./build/music notes "$MIDI_AT/SAMPLE.OPL" "$MIDI_TMP/$1.xmi" > "$to.log";;
        esac
        ./build/music tones "$to.log" > "$to.raw"
        ./build/hqr-c-opl3 same "$to.log" "$to.raw" > "$to.same" || { echo "$*:"; cat "$to.same"; exit 1; }
        rm "$to.raw"' work < "$tmp/work"
    cat "$tmp"/[0-9]*.same | awk '{ n += $1; s += $2 } END { if (n != 29) exit 1; printf "same: %d samples of %d MIDI pieces, as Nuked OPL3 makes them; 4 more are copies\n", s, n }'
    cat "$tmp"/made_*.same | awk '{ n += $1; s += $2 } END { if (n != 40) exit 1; printf "same: %d samples of %d lots of made-up writes to any register, without the rhythm mode\n", s, n }'
    [ "$(cat "$tmp"/*.jumps | grep -c "60 jumps")" = 5 ]
    ./build/music list 1 "$at" > "$tmp/with"; ./build/music list 1 "$tmp/no_cd" > "$tmp/without"
    [ "$(grep -c Notes "$tmp/with") $(grep -c Track "$tmp/with") $(grep -c Notes "$tmp/without") $(grep -c . "$tmp/without")" = "24 9 33 33" ]
    echo "same: 60 jumps in each of 5 MIDI pieces give the sound that is there; with the CD 24 pieces are MIDI, and 33 without it"
}
fights() {
    for f in "$LBA1SRC/SOURCES/FICHE.C" "$LBA2CC/SOURCES/FICHE.CPP"; do [ -f "$f" ] || { echo "SKIPPED: how hard weapons hit, no $f"; return 0; }; done
    python3 scripts/fights.py build/super-holomap-mcp "$ASSETS" "$LBA1SRC/SOURCES" "$LBA2CC/SOURCES"
}
items() {
    for f in "$LBA1SRC/SOURCES/PERSO.C" "$LBA2CC/SOURCES/INVENT.CPP"; do [ -f "$f" ] || { echo "SKIPPED: what objects are for, no $f"; return 0; }; done
    python3 scripts/items.py build/super-holomap-mcp "$ASSETS/lba1-gog-dosbox" "$ASSETS/lba2-gog-dosbox" "$LBA1SRC" "$LBA2CC"
}
campaign() {
    python3 scripts/campaign.py build/super-holomap-mcp "$ASSETS"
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

began=$(date +%s)
start() {
    # Each has a folder of its own, so that none writes over what another is comparing.
    for p in "$@"; do (set -e; tmp=$tmp/$p; mkdir "$tmp"; "$p" $archives; echo "[$p: done at $(($(date +%s) - began)) s]") > "$tmp/$p.log" 2>&1 & echo $! > "$tmp/$p.pid"; done
}
failed=
finish() {
    for p in "$@"; do
        wait "$(cat "$tmp/$p.pid")" || failed="$failed $p"
        cat "$tmp/$p.log"
    done
}
# The parts don't depend on each other. The models keep most cores busy, so they come after the short ones.
archives=$*
short="entries pictures screens rooms objects moves isles holomap roam hurt old old_globe sounds scenes scripts lines people outdoors walks plots lives lives1 credits old_films films player music midi page page_music copies fights items campaign damage"
if [ -n "${CLOSED:-}" ]; then
    for p in midi page page_music copies; do short=$(echo " $short " | sed "s/ $p / /"); done
    echo "not checked in a sandbox: LBA1's own program, MIDI music, the web page's pictures and music, and playing a stream"
fi
if [ -n "${ONLY:-}" ]; then
    start $ONLY
    finish $ONLY
else
    start seeds tests $short
    finish $short
    start models
    finish tests seeds models
fi
# What wasn't checked is easy to miss among the rest.
grep -h "^SKIPPED" "$tmp"/*.log | sort -u | sed 's/^SKIPPED/not checked/' || true
[ -z "$failed" ] || { echo "failed:$failed" >&2; exit 1; }
