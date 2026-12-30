#!/bin/sh
# Unpacks what scripts/package.sh made, or the archive at $1, as somebody who downloaded it would, and starts what is in it.
# Without a game the viewer only gets as far as looking for one. GAMES is a folder with one, or with what
# scripts/made_game.py makes: then it draws too, and the picture goes to the file KEEP.
set -eu
cd "$(dirname "$0")/.."
zip=${1:-$(ls build/package/*.zip)}
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
case "$zip" in
*macos*)
    ditto -x -k "$zip" "$tmp"
    app="$tmp/Super Holomap/Super Holomap.app"
    codesign --verify --strict --deep "$app"
    program="$app/Contents/MacOS/super-holomap"
    server="$tmp/Super Holomap/super-holomap-mcp"
    ;;
*)
    7z x -bso0 -o"$tmp" "$zip"
    if LC_ALL=C grep -ail VCRUNTIME140 "$tmp/Super Holomap"/*.exe; then echo "needs a library that Windows doesn't have" >&2; exit 1; fi
    scripts/try_hqr.sh "$tmp/Super Holomap/hqr.exe"
    program="$tmp/Super Holomap/super-holomap.exe"
    server="$tmp/Super Holomap/super-holomap-mcp.exe"
    ;;
esac
beside=$(dirname "$program")
[ -f "$beside/fonts/ZillaSlab-Bold.ttf" ] || { echo "no font beside the program" >&2; exit 1; }
mkdir "$tmp/empty"
if "$program" --shot "$tmp/no.png" 0 0 "$tmp/empty" 2> "$tmp/said"; then echo "it drew without a game" >&2; exit 1; fi
cat "$tmp/said"
grep -q '^viewer: ' "$tmp/said"
said=$("$server" --version | tr -d '\r')
[ "$said" = "${VERSION:-$(cat VERSION)-dev}" ] || { echo "the server says it is $said" >&2; exit 1; }
if [ -n "${GAMES:-}" ]; then
    "${PYTHON:-python3}" scripts/try_mcp.py "$server" "$GAMES" games '{}' > "$tmp/answer"
    cat "$tmp/answer"
    grep -q '^  LBA[12] ' "$tmp/answer"
    "$program" --shot "$tmp/with.png" 0 0 "$GAMES"
    # Without its font it draws other letters, so this is the font from the package.
    rm "$beside/fonts/ZillaSlab-Bold.ttf"
    "$program" --shot "$tmp/without.png" 0 0 "$GAMES"
    if cmp -s "$tmp/with.png" "$tmp/without.png"; then echo "the font isn't used" >&2; exit 1; fi
    [ -z "${KEEP:-}" ] || cp "$tmp/with.png" "$KEEP"
fi
echo "ok: $zip"
