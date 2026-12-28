#!/bin/sh
# Builds every version into build/. LBA2CC is a checkout of lba2-classic-community, FLADE one of flade,
# LBA1 one of lba1-classic.
set -eu
cd "$(dirname "$0")/.."
LBA2CC=${LBA2CC:-../lba2-classic-community}
lz=$(cd "$LBA2CC/LIB386/SYSTEM" && pwd)/LZ.CPP
svga=$(cd "$LBA2CC/LIB386/SVGA" && pwd)
mkdir -p build
# What doesn't depend on each other is built at the same time.
jobs=
also() { "$@" & jobs="$jobs $!"; }
# Two builds at once in a folder of Blood's stop each other.
blood() {
    "${BLOOD:-$HOME/.blood/bin/blood}" build hqr.main -o build/hqr-blood
    "${BLOOD:-$HOME/.blood/bin/blood}" build viewer.main -o build/viewer
    "${BLOOD:-$HOME/.blood/bin/blood}" build reel.main -o build/reel
    scripts/page.sh
}
rust() {
    cargo build -q --manifest-path rust/Cargo.toml --release
    cargo build -q --manifest-path rust/Cargo.toml --profile checked
    cp rust/target/release/hqr-rust build/hqr-rust
    cp rust/target/checked/hqr-rust build/hqr-rust-checked
}
sounds() {
    clang -std=c11 -O2 -w -c "$FLADE/voc.c" -o build/flade-voc.o
    clang++ -std=c++17 -O2 -w -DSAMPLE_RATE=44100 -I"$lib/H" -I"$lib/AIL/SDL" -DLZ_CPP="\"$lz\"" \
        -DVOC_CPP="\"$lib/AIL/SDL/VOC_HEADER.CPP\"" -DSAMPLE_INC="\"$PWD/build/lba2cc-sample.inc\"" \
        -DVOC_H="\"$FLADE/voc.h\"" cpp/sounds.cpp build/flade-voc.o -o build/hqr-cpp-sounds
}
films() {
    # LBA1's own C for drawing a film's pictures, but for the header that wants all of the game.
    sed 1d "$LBA1/ADFLI_A.C" > build/lba1-adfli.inc
    for f in fla iso9660 hqr voc; do clang -std=c11 -O2 -w -c "$FLADE/$f.c" -o "build/film-$f.o"; done
    clang++ -std=c++17 -O2 -w -I"$FLADE" -DADFLI_INC="\"$PWD/build/lba1-adfli.inc\"" cpp/films.cpp build/film-*.o -o build/hqr-cpp-films
    # flade's copy of libsmacker, not the one in smacker/.
    for f in smacker smk_bitstream smk_hufftree; do clang -O2 -w -c "$FLADE/libsmacker/$f.c" -o "build/flade-$f.o"; done
    clang++ -std=c++17 -O2 -w -I"$FLADE/libsmacker" cpp/smacker.cpp build/flade-smacker.o build/flade-smk_*.o -o build/hqr-cpp-smacker
}
also blood
mkdir -p build/fonts
cp viewer/fonts/ZillaSlab-Bold.ttf build/fonts/
mkdir -p build/names build/empty
# The rooms' names are lba2cc's: the first two columns of its tables of scenes. A row can be for
# several scenes, "151-166"; a table whose second column is a number is about something else.
awk -F'|' '$2 ~ /^ *[0-9]+(-[0-9]+)? *$/ && $3 !~ /^ *[0-9]+ *$/ {
    gsub(/^ +| +$/, "", $3); n = split($2, r, "-")
    for (i = r[1] + 0; i <= r[n] + 0; i++) print i "\t" $3
}' "$LBA2CC/docs/SCENES.md" > build/names/lba2-scenes.txt
also rust
also clang++ -std=c++17 -O2 -w -I"$LBA2CC/LIB386/H" -DLZ_CPP="\"$lz\"" cpp/main.cpp -o build/hqr-cpp
also clang++ -std=c++17 -O2 -w -I"$LBA2CC/LIB386/H" -DLZ_CPP="\"$lz\"" -DGRAPH_CPP="\"$svga/GRAPH.CPP\"" \
    -DSCALESPI_CPP="\"$svga/SCALESPI.CPP\"" cpp/sprites.cpp -o build/hqr-cpp-sprites
# lba2cc's own build writes this header; the room code needs only the one type.
echo 'enum MenuLocalizedLabel { MENU_LABEL_NONE };' > build/empty/MENU_LABELS.H
room=$(cd "$LBA2CC/SOURCES" && pwd)
also clang++ -std=c++14 -O2 -w -I"$LBA2CC/LIB386/H" -I"$room" -Ibuild/empty -DLZ_CPP="\"$lz\"" \
    -DGRAPH_CPP="\"$svga/GRAPH.CPP\"" -DGRILLE_CPP="\"$room/GRILLE.CPP\"" \
    -DGRILLE_A_CPP="\"$room/GRILLE_A.CPP\"" -Wl,-dead_strip cpp/rooms.cpp -o build/hqr-cpp-rooms
lib=$(cd "$LBA2CC/LIB386" && pwd)
also clang++ -std=c++14 -O2 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -I"$lib/H" -DLZ_CPP="\"$lz\"" \
    cpp/models.cpp "$lib"/OBJECT/AFF_OBJ.CPP "$lib"/3D/*.CPP "$lib"/pol_work/*.CPP "$lib"/SVGA/CLIP.CPP \
    "$lib"/SVGA/SCREENXY.CPP "$lib"/SYSTEM/UTILS.CPP -Wl,-dead_strip -o build/hqr-cpp-models
also clang++ -std=c++14 -O2 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -I"$lib/H" -DLZ_CPP="\"$lz\"" \
    cpp/moves.cpp "$lib"/ANIM/*.CPP "$lib"/3D/*.CPP -Wl,-dead_strip -o build/hqr-cpp-moves
ext=$room/3DEXT
# lba2cc's textured fill loses a carry that the game's assembly (POLYTEXT.ASM, adc) keeps, which shows
# in a few pixels. A corrected copy is compiled.
sed 's/(decU_intZ > (0xFFFFFFFF - POLYTEXT_DecMapUIntZBuf - carry))/((U64)decU_intZ + POLYTEXT_DecMapUIntZBuf + carry > 0xFFFFFFFF)/' \
    "$lib/pol_work/POLYTEXT.CPP" > build/POLYTEXT.CPP
grep -q '(U64)decU_intZ + POLYTEXT' build/POLYTEXT.CPP
also clang++ -std=c++14 -O2 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -I"$lib/H" -I"$ext" -I"$room" -Ibuild/empty \
    -DLBA_GAME -DLZ_CPP="\"$lz\"" -DTERRAIN_CPP="\"$ext/TERRAIN.CPP\"" -DVAR_EXT_CPP="\"$ext/VAR_EXT.CPP\"" \
    -DLOADISLE_CPP="\"$ext/LOADISLE.CPP\"" -DDECORS_CPP="\"$ext/DECORS.CPP\"" \
    cpp/isles.cpp "$lib"/OBJECT/AFF_OBJ.CPP "$lib"/3D/*.CPP build/POLYTEXT.CPP \
    $(ls "$lib"/pol_work/*.CPP | grep -v POLYTEXT.CPP) "$lib"/SVGA/CLIP.CPP \
    "$lib"/SVGA/SCREENXY.CPP "$lib"/SYSTEM/UTILS.CPP "$lib"/SYSTEM/QSORT.CPP -Wl,-dead_strip -o build/hqr-cpp-isles
# lba2cc's WAV reader and ADPCM decoder are part of its mixer, which needs SDL. The two parts are cut
# out by their headings.
FLADE=$(cd "${FLADE:-../flade}/src" && pwd)
awk '/^\/\* ── / { on = /IMA ADPCM|WAV parser/ } on' "$lib/AIL/SDL/SAMPLE.CPP" > build/lba2cc-sample.inc
grep -q DecodeImaAdpcm build/lba2cc-sample.inc && grep -q SkipWavHeaderIfPresent build/lba2cc-sample.inc
also sounds
LBA1=$(cd "${LBA1:-../lba1-classic}/SOURCES" && pwd)
also films
for j in $jobs; do wait "$j"; done
