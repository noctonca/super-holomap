#!/bin/sh
# From a clean main to everything published: all checks against the games on this computer, then a push, which has CI make a
# release, then the web page. Stops at whatever isn't right. `git config ship.check COMMAND` is a check of your own that has to
# pass too, for what must never be published; without one it refuses. ship.sh --no-page leaves the page as it is.
set -eu
unset ONLY CLOSED
cd "$(dirname "$0")/.."
own=$(git config ship.check) || { echo "set ship.check first: git config ship.check COMMAND" >&2; exit 1; }
clean() { [ "$(git branch --show-current)" = main ] && [ -z "$(git status --porcelain)" ]; }
clean || { echo "this isn't a clean main" >&2; exit 1; }
git fetch -q origin main
head=$(git rev-parse HEAD)
sh -c "$own"
others=$(git log origin/main..HEAD --format='%ae%n%ce' | sort -u | grep -v 'users.noreply.github.com$' || :)
[ -z "$others" ] || { echo "a commit has an address in it that isn't GitHub's no-reply" >&2; exit 1; }
data=$(git log origin/main..HEAD --name-only --format= | grep -iE '\.(hqr|smk|fla|wav|ogg|voc|obl|ile|dot|exe)$' || :)
[ -z "$data" ] || { echo "these may be the games' files: $data" >&2; exit 1; }
# The checks run what was built last.
for made in hqr-blood viewer super-holomap-mcp page/viewer.wasm; do
    [ -z "$(find . -name '*.blood' -newer "build/$made" -print -quit)" ] || { echo "build/$made is older than the code: run scripts/build.sh first" >&2; exit 1; }
done
scripts/verify.sh
clean && [ "$(git rev-parse HEAD)" = "$head" ] || { echo "something changed during the checks" >&2; exit 1; }
git push origin main
[ "${1:-}" = --no-page ] || scripts/publish.sh
echo "shipped $head"
