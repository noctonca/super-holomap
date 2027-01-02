#!/bin/sh
# Builds the web page and pushes it to the gh-pages branch of `origin`, as its only commit.
set -eu
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first." >&2; exit 1; }
rm -f build/page/viewer.wasm build/page/films.wasm build/page/tunes.wasm
scripts/page.sh
[ -f build/page/viewer.wasm ] && [ -f build/page/films.wasm ] && [ -f build/page/tunes.wasm ] || { echo "The page was not built." >&2; exit 1; }
cp LICENSE build/page/LICENSE.txt
touch build/page/.nojekyll
# A page is made of these files and no others, so nothing that was left in the folder goes along.
files=".nojekyll BLOOD-LICENSE.txt LIBSMACKER-LICENSE.txt LICENSE.txt OFL.txt OPL3-LICENSE.txt ZillaSlab-Bold.ttf core.js desk.js disc.js files.js films.js films.wasm index.html shelf.js toolkit.js tunes.js tunes.wasm viewer.js viewer.wasm"
for f in $(git ls-files web/page); do
    case " $files " in *" ${f##*/} "*) ;; *) echo "$f isn't in the list of what is published." >&2; exit 1;; esac
done
index=$(mktemp -u)
trap 'rm -f "$index"' EXIT
for f in $files; do
    GIT_INDEX_FILE=$index git update-index --add --cacheinfo "100644,$(git hash-object -w "build/page/$f"),$f"
done
tree=$(GIT_INDEX_FILE=$index git write-tree)
commit=$(git commit-tree "$tree" -m "The page as built from $(git rev-parse --short HEAD)")
git push --force origin "$commit:refs/heads/gh-pages"
