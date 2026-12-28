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
cp web/page/* viewer/fonts/ZillaSlab-Bold.ttf viewer/fonts/OFL.txt build/page/
# Part of Blood's own library is in the program.
cp "${BLOOD_LICENSE:-$HOME/.blood/default/LICENSE}" build/page/BLOOD-LICENSE.txt
