#!/bin/sh
# Builds every version into build/. LBA2CC is a checkout of lba2-classic-community, FLADE one of flade, LBA1SRC one of
# lba1-classic.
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
    : > build/began
    "${BLOOD:-$HOME/.blood/bin/blood}" build hqr.main -o build/hqr-blood
    "${BLOOD:-$HOME/.blood/bin/blood}" build app.main -o build/viewer
    "${BLOOD:-$HOME/.blood/bin/blood}" build reel.main -o build/reel
    "${BLOOD:-$HOME/.blood/bin/blood}" build listen.main -o build/music
    "${BLOOD:-$HOME/.blood/bin/blood}" build agent.main -o build/super-holomap-mcp
    scripts/page.sh
    # Blood leaves alone what a change doesn't reach. It is as new as the code was when this began, which ship.sh asks for.
    touch -r build/began build/hqr-blood build/viewer build/reel build/music build/super-holomap-mcp build/page/viewer.wasm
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
    sed 1d "$one/ADFLI_A.C" > build/lba1-adfli.inc
    for f in fla iso9660 hqr voc; do clang -std=c11 -O2 -w -c "$FLADE/$f.c" -o "build/film-$f.o"; done
    clang++ -std=c++17 -O2 -w -I"$FLADE" -DADFLI_INC="\"$PWD/build/lba1-adfli.inc\"" cpp/films.cpp build/film-*.o -o build/hqr-cpp-films
    # flade's copy of libsmacker, not the one in smacker/.
    for f in smacker smk_bitstream smk_hufftree; do clang -O2 -w -c "$FLADE/libsmacker/$f.c" -o "build/flade-$f.o"; done
    clang++ -std=c++17 -O2 -w -I"$FLADE/libsmacker" cpp/smacker.cpp build/flade-smacker.o build/flade-smk_*.o -o build/hqr-cpp-smacker
    clang -std=gnu89 -O2 -w -I"$FLADE" -DADFLI_INC="\"$PWD/build/lba1-adfli.inc\"" -DPLAYFLA_INC="\"$PWD/build/lba1-playfla.inc\"" \
        -DFADES_INC="\"$PWD/build/lba1-fades.inc\"" cpp/player1.c build/film-iso9660.o -o build/hqr-c-player1
    clang++ -std=c++17 -O2 -w -I"$FLADE/libsmacker" -I"$lib/H" -DPLAYACF_INC="\"$PWD/build/lba2cc-playacf.inc\"" cpp/player2.cpp \
        "$lib/VIDEO_AUDIO_RESAMPLE/VIDEO_AUDIO_RESAMPLE.CPP" build/flade-smacker.o build/flade-smk_*.o -o build/hqr-cpp-player2
}
also blood
mkdir -p build/fonts
cp viewer/fonts/ZillaSlab-Bold.ttf build/fonts/
# The viewer has this library in it, and a translation of the other.
cp smacker/libsmacker/COPYING.txt build/LIBSMACKER-LICENSE.txt
cp cpp/opl3/LICENSE build/OPL3-LICENSE.txt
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
also clang++ -std=c++14 -O2 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -I"$lib/H" -I"$ext" -I"$room" -Ibuild/empty \
    -DLBA_GAME -DLZ_CPP="\"$lz\"" -DTERRAIN_CPP="\"$ext/TERRAIN.CPP\"" -DVAR_EXT_CPP="\"$ext/VAR_EXT.CPP\"" \
    -DLOADISLE_CPP="\"$ext/LOADISLE.CPP\"" -DDECORS_CPP="\"$ext/DECORS.CPP\"" \
    -DNEARSCENERY_CPP="\"$room/NEARSCENERY.CPP\"" cpp/isles.cpp "$lib"/OBJECT/AFF_OBJ.CPP "$lib"/OBJECT/BODY_LE.CPP "$lib"/3D/*.CPP "$lib"/pol_work/*.CPP "$lib"/SVGA/CLIP.CPP \
    "$lib"/SVGA/SCREENXY.CPP "$lib"/SYSTEM/UTILS.CPP "$lib"/SYSTEM/QSORT.CPP -Wl,-dead_strip -o build/hqr-cpp-isles
# The globe and the plans in one program: their files' shared header can be read only once. And the functions
# that find a text or a journey, cut out of both games' sources.
for f in HOLOPLAN HOLOBODY; do sed '/#include "C_EXTERN.H"/d' "$room/$f.CPP" > build/$f.CPP; done
one=${LBA1SRC:-../lba1-classic}/SOURCES
awk '/^S32 (FindText|GetText)\(/ { on = 1 } on; /^}/ { on = 0 }' "$room/MESSAGE.CPP" > build/lba2cc-text.inc
awk '/^LONG +(FindText|GetText)\(/ || /^WORD.*GiveTrajPtr/ { on = 1 } on; /^}/ { on = 0 }' \
    "$one/MESSAGE.C" "$one/HOLOMAP.C" > build/lba1-holomap.inc
grep -q GetText build/lba2cc-text.inc && grep -q GetText build/lba1-holomap.inc && grep -q GiveTrajPtr build/lba1-holomap.inc
also clang++ -std=c++14 -O2 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -I"$lib/H" -I"$room" -I"$ext" -Ibuild/empty \
    -DLBA_GAME -DLZ_CPP="\"$lz\"" -DHOLOGLOB_CPP="\"$room/HOLOGLOB.CPP\"" -DHOLOPLAN_CPP="\"$PWD/build/HOLOPLAN.CPP\"" \
    -DHOLOBODY_CPP="\"$PWD/build/HOLOBODY.CPP\"" -DLBA1_INC="\"$PWD/build/lba1-holomap.inc\"" \
    -DLBA2_INC="\"$PWD/build/lba2cc-text.inc\"" cpp/holomap.cpp "$lib"/OBJECT/AFF_OBJ.CPP "$lib"/3D/*.CPP "$lib"/pol_work/*.CPP "$lib"/SVGA/CLIP.CPP "$lib"/SVGA/BOX.CPP "$lib"/SVGA/SCALEBOX.CPP \
    "$lib"/SVGA/SCREENXY.CPP "$lib"/SYSTEM/UTILS.CPP -Wl,-dead_strip -o build/hqr-cpp-holomap
# lba2cc's WAV reader and ADPCM decoder are part of its mixer, which needs SDL. The two parts are cut
# out by their headings.
FLADE=$(cd "${FLADE:-../flade}/src" && pwd)
awk '/^\/\* ── / { on = /IMA ADPCM|WAV parser/ } on' "$lib/AIL/SDL/SAMPLE.CPP" > build/lba2cc-sample.inc
grep -q DecodeImaAdpcm build/lba2cc-sample.inc && grep -q SkipWavHeaderIfPresent build/lba2cc-sample.inc
also sounds
# The functions that show a full-screen picture, by their first lines, and LBA1's numbers for the pictures.
awk '/^void EffectPcx\(/ { on = 1 } on; /^}/ { on = 0 }' "$room/GAMEMENU.CPP" > build/lba2cc-effectpcx.inc
awk '/^void[ \t]+RessPict\(/ { on = 1 } on; /^}/ { on = 0 }' "$one/GAMEMENU.C" > build/lba1-resspict.inc
grep -E '^#define[[:space:]]+RESS_(PAL|[A-Z0-9_]+_P(CR|AL))[[:space:]]' "$one/COMMON.H" > build/lba1-screens.h
grep -q EffectPcx build/lba2cc-effectpcx.inc && grep -q RessPict build/lba1-resspict.inc
also clang++ -std=c++17 -O2 -w -I"$lib/H" -I"$room" -DEFFECT_PCX="\"$PWD/build/lba2cc-effectpcx.inc\"" \
    -DRESS_PICT="\"$PWD/build/lba1-resspict.inc\"" -DLBA1_CONSTANTS="\"$PWD/build/lba1-screens.h\"" cpp/screens.cpp \
    "$room/IMAGE_LOAD.CPP" "$lib"/SYSTEM/HQRLOAD.CPP "$lib"/SYSTEM/HQFILE.CPP "$lib"/SYSTEM/LZ.CPP \
    -Wl,-dead_strip -o build/hqr-cpp-screens
# The scenes, by each game's own loader. What the loaders ask of files that need the rest of the game is cut
# out of those files.
awk '/^const char \*IleLst|^(void PtrProjectSprite|S32 PtrProjectPoint|S32 Search(Anim|Body))\(/ { on = 1 }
    on; /^}$/ { on = 0 }' \
    "$room/EXTFUNC.CPP" "$room/INTEXT.CPP" "$room/FICHE.CPP" > build/lba2cc-scenes.inc
LC_ALL=C awk '/^WORD\tSearch(Anim|Body)\(/ { on = 1 } /^\/\*\342/ { on = 0 } on' "$one/FICHE.C" > build/lba1-search.inc
for f in InitGrilleExt PtrProjectSprite PtrProjectPoint SearchAnim SearchBody; do grep -q "$f(" build/lba2cc-scenes.inc; done
[ "$(grep -c '^WORD' build/lba1-search.inc)" = 2 ]
# LBA1's sources ask for headers of a DOS compiler that these parts of them don't use.
for h in dos direct conio io i86; do : > build/empty/$h.h; done
scenes1() {
    clang++ -std=c++17 -O2 -w -I"$lib/H" -DLZ_CPP="\"$lz\"" -c cpp/entry.cpp -o build/entry.o
    clang -x c -std=gnu89 -O1 -w -fno-strict-aliasing -Dmain=game_main -Dcdecl= -Dfar= -D__far= -D__loadds= -D__interrupt= -D__cdecl= \
        -D_MAX_PATH=256 -D_MAX_DRIVE=4 -D_MAX_DIR=256 -D_MAX_FNAME=256 -D_MAX_EXT=256 -Ibuild/empty -I"$one/../LIB386" -I"$one" \
        -DSEARCH_INC="\"$PWD/build/lba1-search.inc\"" cpp/scenes1.c "$one"/DISKFUNC.C "$one"/OBJECT.C \
        "$one"/GLOBAL.C "$one"/GRILLE.C "$one"/GRILLE_A.C -x none build/entry.o -lc++ -Wl,-dead_strip -o build/hqr-c-scenes1
}
also scenes1
also clang++ -std=c++14 -O2 -w -Wno-c++11-narrowing -I"$lib/H" -I"$room" -I"$ext" -Ibuild/empty -DLZ_CPP="\"$lz\"" \
    -DGRILLE_CPP="\"$room/GRILLE.CPP\"" -DSCENES_INC="\"$PWD/build/lba2cc-scenes.inc\"" cpp/scenes.cpp "$room"/DISKFUNC.CPP \
    "$room"/OBJECT.CPP "$room"/GLOBAL.CPP "$room"/GRILLE_A.CPP "$lib"/3D/*.CPP "$lib"/ANIM/CLEAR.CPP "$lib"/ANIM/BODY.CPP \
    -Wl,-dead_strip -o build/hqr-cpp-scenes
# LBA2's rooms with everybody in them, on a screen that takes a whole room. What the drawing asks for when a room isn't
# all there is to draw isn't linked in.
people() {
    mkdir -p build/people/SYSTEM
    sed 's/#define ADELINE_MAX_Y_RES 1080/#define ADELINE_MAX_Y_RES 2048/' "$lib/H/SYSTEM/LIMITS.H" > build/people/SYSTEM/LIMITS.H
    sed 's/^#define MAX_BRICK 512/#define MAX_BRICK 4096/' "$room/GRILLE.CPP" > build/people/GRILLE.CPP
    grep -q 'Y_RES 2048' build/people/SYSTEM/LIMITS.H && grep -q 'MAX_BRICK 4096' build/people/GRILLE.CPP
    awk '/^(void[ \t]+(InitBodyZV|DrawRecover3|RefreshGrille|PtrAffGraph|ClearScreenMinMax|AdjustScreenMinMax)|S32 DrawRecover|U8 \*GetPtrSprite)\(/ { on = 1 }
        on; /^}\r?$/ { on = 0 }' "$room/FICHE.CPP" "$room/INTEXT.CPP" "$room/EXTRA.CPP" > build/people/parts.inc
    [ "$(grep -c '^}' build/people/parts.inc)" = 8 ]
    # And the same people walking, which takes the same files and the tracks' own.
    here=$PWD
    mkdir -p build/people/parts
    # An animation of more groups than the last one takes the new ones from its first frame. ANIM.ASM counts their eight
    # bytes; ANIM.CPP counts them as eight numbers of four and reads elsewhere.
    sed 's/(increasedToNbGroups + 1) \* 8;/(increasedToNbGroups + 1) * 2;/' "$lib/ANIM/ANIM.CPP" > build/people/ANIM.CPP
    grep -q 'NbGroups + 1) \* 2;' build/people/ANIM.CPP
    (cd build/people/parts && clang++ -c -std=c++14 -O2 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -I"$here/build/people" -I"$lib/H" \
        -I"$room" -I"$ext" -I"$here/build/empty" -DLZ_CPP="\"$lz\"" -DGRILLE_CPP="\"$here/build/people/GRILLE.CPP\"" \
        -DSCENES_INC="\"$here/build/lba2cc-scenes.inc\"" -DPEOPLE_INC="\"$here/build/people/parts.inc\"" "$here"/cpp/people.cpp "$here"/cpp/walks.cpp \
        "$room"/GERETRAK.CPP "$room"/DISKFUNC.CPP "$room"/OBJECT.CPP "$room"/GLOBAL.CPP \
        "$room"/GRILLE_A.CPP "$room"/SORT.CPP "$ext"/LBA_EXT.CPP "$lib"/3D/*.CPP $(ls "$lib"/ANIM/*.CPP | grep -v /ANIM.CPP) "$here"/build/people/ANIM.CPP "$lib"/OBJECT/AFF_OBJ.CPP \
        "$lib"/pol_work/*.CPP "$lib"/SVGA/GRAPH.CPP "$lib"/SVGA/SCALESPI.CPP \
        "$lib"/SVGA/CLIP.CPP "$lib"/SVGA/CALCMASK.CPP "$lib"/SVGA/COPYMASK.CPP "$lib"/SVGA/CPYBLOCK.CPP "$lib"/SYSTEM/UTILS.CPP "$lib"/SYSTEM/FASTCPYF.CPP)
    parts=$(ls build/people/parts/*.o | grep -v -e '/people.o$' -e '/walks.o$' -e '/stand_ins.o$')
    clang++ build/people/parts/people.o $parts -Wl,-dead_strip,-undefined,dynamic_lookup,-no_fixup_chains -o build/hqr-cpp-people
    python3 cpp/stand_ins.py build/people/parts/stand_ins.c build/people/parts/walks.o $parts
    clang -w -c build/people/parts/stand_ins.c -o build/people/parts/stand_ins.o
    clang++ build/people/parts/walks.o build/people/parts/stand_ins.o $parts -o build/hqr-cpp-walks
    # And living there together. Nobody is hit in this copy.
    mkdir -p build/lives
    sed '/#include "C_EXTERN.H"/d' "$room/GERELIFE.CPP" > build/lives/GERELIFE.CPP
    sed 's/^void HitObj(.*{/& return;/' "$room/OBJECT.CPP" > build/lives/OBJECT.CPP
    grep -q '{ return;' build/lives/OBJECT.CPP
    (cd build/lives && clang++ -c -std=c++14 -O2 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -I"$here/build/people" -I"$lib/H" \
        -I"$room" -I"$ext" -I"$here/build/empty" -I"$here/cpp" -DLZ_CPP="\"$lz\"" -DGRILLE_CPP="\"$here/build/people/GRILLE.CPP\"" \
        -DSCENES_INC="\"$here/build/lba2cc-scenes.inc\"" -DPEOPLE_INC="\"$here/build/people/parts.inc\"" \
        -DGERELIFE_CPP="\"$here/build/lives/GERELIFE.CPP\"" "$here"/cpp/lives.cpp OBJECT.CPP)
    parts="$(echo "$parts" | grep -v '/OBJECT.o$') build/lives/OBJECT.o"
    python3 cpp/stand_ins.py build/lives/stand_ins.c build/lives/lives.o $parts
    clang -w -c build/lives/stand_ins.c -o build/lives/stand_ins.o
    clang++ build/lives/lives.o build/lives/stand_ins.o $parts -o build/hqr-cpp-lives
}
also people
# The scenes outdoors with their people, by AffScene itself with the land's code around it. After the rooms' people, whose
# ANIM.CPP it takes.
outdoors() {
    here=$PWD
    mkdir -p build/outdoors
    (cd build/outdoors && clang++ -c -std=c++14 -O2 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -DLBA_GAME -I"$lib/H" \
        -I"$room" -I"$ext" -I"$here/build/empty" -DLZ_CPP="\"$lz\"" "$here"/cpp/outdoors.cpp \
        $(for f in EXTFUNC BEZIER INTEXT FICHE EXTRA GERETRAK DISKFUNC OBJECT GLOBAL GRILLE_A SORT ZV FLOW_A; do echo "$room/$f.CPP"; done) \
        $(for f in LBA_EXT TERRAIN LOADISLE GLOBEXT DECORS MAPTOOLS BOXZBUF; do echo "$ext/$f.CPP"; done) \
        "$lib"/3D/*.CPP $(ls "$lib"/ANIM/*.CPP | grep -v /ANIM.CPP) "$here"/build/people/ANIM.CPP "$lib"/OBJECT/AFF_OBJ.CPP \
        "$lib"/pol_work/*.CPP \
        $(for f in GRAPH SCALESPI CLIP CALCMASK COPYMASK CPYBLOCK SCREENXY; do echo "$lib/SVGA/$f.CPP"; done) \
        $(for f in UTILS SYSTEM FASTCPYF QSORT; do echo "$lib/SYSTEM/$f.CPP"; done))
    parts=$(ls build/outdoors/*.o | grep -v '/stand_ins.o$')
    python3 cpp/stand_ins.py build/outdoors/stand_ins.c $parts
    clang -w -c build/outdoors/stand_ins.c -o build/outdoors/stand_ins.o
    clang++ $parts build/outdoors/stand_ins.o -o build/hqr-cpp-outdoors
    # And living there, as in rooms, where nothing is thrown or found either.
    mkdir -p build/lives_out
    (cd build/lives_out && clang++ -c -std=c++14 -O2 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -DLBA_GAME -I"$lib/H" -I"$here/cpp" \
        -I"$room" -I"$ext" -I"$here/build/empty" -DLZ_CPP="\"$lz\"" -DOUTDOORS_MAIN=outdoors_main -DGERELIFE_CPP="\"$here/build/lives/GERELIFE.CPP\"" "$here"/cpp/lives.cpp "$here"/build/lives/OBJECT.CPP)
    parts="$(echo "$parts" | grep -v -e '/OBJECT.o$' -e '/outdoors.o$' -e '/EXTRA.o$') build/lives_out/OBJECT.o"
    python3 cpp/stand_ins.py build/lives_out/stand_ins.c build/lives_out/lives.o $parts
    clang -w -c build/lives_out/stand_ins.c -o build/lives_out/stand_ins.o
    clang++ build/lives_out/lives.o build/lives_out/stand_ins.o $parts -o build/hqr-cpp-lives-outdoors
    # The end credits, whose people are drawn as those outdoors.
    mkdir -p build/credits
    (cd build/credits && clang++ -c -std=c++14 -O2 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -DLBA_GAME -I"$lib/H" -I"$here/cpp" \
        -I"$room" -I"$ext" -I"$here/build/empty" -DLZ_CPP="\"$lz\"" -DOUTDOORS_MAIN=outdoors_main "$here"/cpp/end_credits.cpp "$room"/CREDITS.CPP "$room"/CREDITS_PARSE.CPP "$lib"/SVGA/FONT.CPP "$lib"/SVGA/MASK.CPP)
    parts="$(ls build/outdoors/*.o | grep -v -e '/stand_ins.o$' -e '/outdoors.o$') $(ls build/credits/*.o | grep -v '/stand_ins.o$')"
    python3 cpp/stand_ins.py build/credits/stand_ins.c $parts
    clang -w -c build/credits/stand_ins.c -o build/credits/stand_ins.o
    clang++ $parts build/credits/stand_ins.o -o build/hqr-cpp-credits
}
# The scripts of both games, by their own DoTrack and DoLife. Those call most of a game, so whatever isn't there gets a
# stand-in (cpp/stand_ins.py). They need clang's object files, one for each source.
scripts() {
    mkdir -p build/scripts1/LIB_SYS build/scripts2
    for f in GERETRAK GERELIFE; do
        sed '/#include "C_EXTERN.H"/d' "$room/$f.CPP" > build/scripts2/$f.CPP
        sed '/#include.*"c_extern.h"/d' "$one/$f.C" > build/scripts1/$f.C
    done
    for f in cpp/scripts.cpp "$room"/DISKFUNC.CPP "$room"/OBJECT.CPP "$room"/GLOBAL.CPP "$room"/GRILLE_A.CPP "$lib"/3D/*.CPP "$lib"/ANIM/CLEAR.CPP "$lib"/ANIM/BODY.CPP; do
        clang++ -std=c++14 -O1 -w -Wno-c++11-narrowing -ffp-contract=off -fno-strict-aliasing -I"$lib/H" -I"$room" -I"$ext" -Ibuild/empty \
            -DLZ_CPP="\"$lz\"" -DGRILLE_CPP="\"$room/GRILLE.CPP\"" -DSCENES_INC="\"$PWD/build/lba2cc-scenes.inc\"" \
            -DGERETRAK_CPP="\"$PWD/build/scripts2/GERETRAK.CPP\"" -DGERELIFE_CPP="\"$PWD/build/scripts2/GERELIFE.CPP\"" \
            -c "$f" -o "build/scripts2/$(basename "$(dirname "$f")")_$(basename "$f").o"
    done
    # Its `long` is four bytes, in the scripts too.
    { echo '#include <signal.h>'; echo '#include <unistd.h>'; echo '#define long int'; sed 's/long int/int/' "$one/../LIB386/LIB_SYS/ADELINE.H"; } > build/scripts1/LIB_SYS/ADELINE.H
    for f in cpp/scripts1.c "$one"/DISKFUNC.C "$one"/OBJECT.C "$one"/GLOBAL.C "$one"/GRILLE.C "$one"/GRILLE_A.C; do
        clang -x c -std=gnu89 -O1 -w -fno-strict-aliasing -Dmain=game_main -Dcdecl= -Dfar= -D__far= -D__loadds= -D__interrupt= -D__cdecl= \
            -D_MAX_PATH=256 -D_MAX_DRIVE=4 -D_MAX_DIR=256 -D_MAX_FNAME=256 -D_MAX_EXT=256 -Ibuild/scripts1 -Ibuild/empty -I"$one/../LIB386" -I"$one" \
            -DSEARCH_INC="\"$PWD/build/lba1-search.inc\"" -DGERETRAK_C="\"$PWD/build/scripts1/GERETRAK.C\"" \
            -DGERELIFE_C="\"$PWD/build/scripts1/GERELIFE.C\"" -c "$f" -o "build/scripts1/$(basename "$f").o"
    done
    clang++ -std=c++17 -O2 -w -I"$lib/H" -DLZ_CPP="\"$lz\"" -c cpp/entry.cpp -o build/scripts1/entry.cpp.o
    for g in 1 2; do
        python3 cpp/stand_ins.py build/scripts$g/stand_ins.c build/scripts$g/*.[cCp]*.o
        clang -w -c build/scripts$g/stand_ins.c -o build/scripts$g/stand_ins.o
    done
    clang++ build/scripts1/*.o -o build/hqr-c-scripts1
    clang++ build/scripts2/*.o -o build/hqr-cpp-scripts
}
also scripts
# Which voice a text has: what both games open its island's files with, look for it with and say it with.
LC_ALL=C awk '/^(const char \*List(Language|FileText)\[|(void|S32) (InitFileNar|InitSpeak|InitDial|FindText|Speak)\()/ && !done[$0]++ { on = 1 } on; /^}/ || /};$/ { on = 0 }' \
    "$room/MESSAGE.CPP" > build/lba2cc-speak.inc
LC_ALL=C awk '/^(char +\*List(Language|FileText)\[|(void|LONG)[ \t]+(InitFileNar|InitSpeak|InitDial|FindText|Speak)\()/ { on = 1 } on; /^}/ || /} ;/ { on = 0 }' \
    "$one/MESSAGE.C" > build/lba1-speak.inc
for f in build/lba2cc-speak.inc build/lba1-speak.inc; do [ "$(grep -cE '^(void|LONG|S32)[ 	]' "$f")" = 5 ]; done
also clang++ -std=c++17 -O2 -w -Wno-c++11-narrowing -Wno-writable-strings -I"$lib/H" -DCDROM -DLZ_CPP="\"$lz\"" -DLBA1_INC="\"$PWD/build/lba1-speak.inc\"" \
    -DLBA2_INC="\"$PWD/build/lba2cc-speak.inc\"" cpp/lines.cpp -o build/hqr-cpp-lines
# The loop that plays a film in LBA1, with what it calls, up to its last fade. The shipped program stops all sounds
# where this source, whose number has no sign, would stop none.
LC_ALL=C awk '/^\/\/ Define pour les fichiers format FLA/ { on = 1 } /^\/\/ \*\*\*/ { on = 0 }
    /^(void|WORD)[\t ]+(LoadNextFrameFla|DrawNextFrameFla|InitFla|GestionPalette|PlayAnimFla) *\(/ { on = last = 1 } /PlayAnimFla *\(/ { loop = 1 }
    on && !(loop && /FadeToBlack/); /^}/ && last { on = last = loop = 0 }' "$one/PLAYFLA.C" |
    sed 's/HeaderSampleStopFlaNew.Numero == -1/(WORD)&/; s/cadence = TimerRef/cadence = Ticks()/; s/NbTip = TimerRef/NbTip = Wait()/' > build/lba1-playfla.inc
LC_ALL=C awk '/^void Fade(Pal|ToBlack|ToPal)\(/ { on = 1 } on; /^}/ { on = 0 }' "$one/AMBIANCE.C" > build/lba1-fades.inc
for f in InitFla GestionPalette 'Ticks()' 'Wait()'; do grep -qF "$f" build/lba1-playfla.inc; done
[ "$(grep -c '^void Fade' build/lba1-fades.inc)" = 3 ]
# And what lba2cc plays with each frame of a film.
awk '/^static void PushCurrentFrameVideoAudio\(/ { on = 1 } on; /^}/ { on = 0 }' "$room/PLAYACF.CPP" > build/lba2cc-playacf.inc
grep -q PushVideoAudio build/lba2cc-playacf.inc
also films
# The music of LBA2 by lba2cc's decoders, and which piece each number means there.
music() {
    clang -std=c11 -O2 -w -c "$FLADE/iso9660.c" -o build/music-iso9660.o
    clang++ -std=c++17 -O2 -w -DLBA2_AIL_XAUDIO2 -D__cdecl= -I"$lib/H" -I"$lib/AIL/SDL" -I"$FLADE" -DLISTS_INC="\"$PWD/build/lba2cc-music.inc\"" \
        -DSTB_VORBIS_C="\"$lib/AIL/SDL/stb_vorbis.c\"" cpp/music.cpp "$lib/AIL/SDL/WAV_DECODE.CPP" build/music-iso9660.o -o build/hqr-cpp-music
}
awk '/^(char ListJingle|U8 TrackCD)\[/ { on = 1 } on; /^};/ { on = 0 }' "$room/MUSIC.CPP" > build/lba2cc-music.inc
[ "$(grep -c '^};' build/lba2cc-music.inc)" = 2 ]
also music
# The sound chip that LBA1's MIDI music is played on, by somebody else.
also clang -std=c11 -O3 -w cpp/opl3.c cpp/opl3/opl3.c -o build/hqr-c-opl3
for j in $jobs; do wait "$j"; done
outdoors
