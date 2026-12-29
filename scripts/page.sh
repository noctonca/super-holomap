#!/bin/sh
# Builds the web page into build/page. WASM_LD is LLVM's wasm-ld; emscripten brings one along.
set -eu
cd "$(dirname "$0")/.."
if [ -z "${WASM_LD:-}" ]; then
    WASM_LD=$(command -v wasm-ld || echo /opt/homebrew/opt/emscripten/libexec/llvm/bin/wasm-ld)
fi
[ -x "$WASM_LD" ] || { echo "SKIPPED: the web page, no wasm-ld (WASM_LD)"; exit 0; }
export WASM_LD
mkdir -p build/page
BLOOD_WASM_LD="$PWD/scripts/wasm-ld.sh" "${BLOOD:-$HOME/.blood/bin/blood}" build web.start \
    --target wasm32-unknown-unknown --emit cdylib -o build/page/viewer.wasm
# What reads the films is a program of its own, which the page loads only for somebody who has them, and so is what reads the music.
BLOOD_WASM_LD="$PWD/scripts/wasm-ld.sh" "${BLOOD:-$HOME/.blood/bin/blood}" build reelpage.start \
    --target wasm32-unknown-unknown --emit cdylib -o build/page/films.wasm
BLOOD_WASM_LD="$PWD/scripts/wasm-ld.sh" "${BLOOD:-$HOME/.blood/bin/blood}" build tunepage.start \
    --target wasm32-unknown-unknown --emit cdylib -o build/page/tunes.wasm
cp web/page/* viewer/fonts/ZillaSlab-Bold.ttf viewer/fonts/OFL.txt build/page/
# libsmacker, which reads LBA2's films, is in films.wasm.
cp smacker/libsmacker/COPYING.txt build/page/LIBSMACKER-LICENSE.txt
# The sound chip in tunes.wasm is a translation of Nuked OPL3.
cp cpp/opl3/LICENSE build/page/OPL3-LICENSE.txt
# Part of Blood's own library is in the program.
cp "${BLOOD_LICENSE:-$HOME/.blood/default/LICENSE}" build/page/BLOOD-LICENSE.txt
