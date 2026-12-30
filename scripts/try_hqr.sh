#!/bin/sh
# Starts the unpacker, the program at $1, on a small archive made here: it needs no game, so it runs anywhere.
set -eu
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
# Two entries, their table first: "hello" as it is, and "aaaaaaaa" packed as an a and seven more like the last.
printf '\014\0\0\0\033\0\0\0\051\0\0\0\005\0\0\0\005\0\0\0\0\0hello\010\0\0\0\004\0\0\0\001\0\001a\005\0' > "$tmp/two.hqr"
"$1" list "$tmp/two.hqr"
"$1" extract "$tmp/two.hqr" 0 "$tmp/0"
"$1" extract "$tmp/two.hqr" 1 "$tmp/1"
[ "$(cat "$tmp/0") $(cat "$tmp/1")" = "hello aaaaaaaa" ] || { echo "$1 took something else out of it" >&2; exit 1; }
# And one that isn't there is refused.
if "$1" list "$tmp/none.hqr"; then echo "$1 read a file that isn't there" >&2; exit 1; fi
echo "ok: $1 unpacks"
