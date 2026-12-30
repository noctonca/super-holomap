#!/bin/sh
# Publishes a release of this commit on GitHub with the downloads in a folder: release.sh 0.1.5 DIR. CI runs it. Its notes are
# what the commits since the last one say.
set -eu
cd "$(dirname "$0")/.."
version=$1; dir=$2
(cd "$dir" && $(command -v sha256sum || echo shasum -a 256) -c SHA256SUMS)
last=$(git tag --list 'v*' --sort=-v:refname | head -1)
notes=$(mktemp); trap 'rm -f "$notes"' EXIT
{
    if [ -n "$last" ]; then
        echo "Since ${last#v}:"
        echo
        git log --no-merges --reverse --format='- %s' "$last..HEAD"
    else
        echo "The first release: a viewer for the files of Little Big Adventure 1 and 2, and a server that answers AI agents' questions about them."
        echo "On Windows it has run on one PC, and nobody has listened to its sound there yet."
    fi
    echo
    echo "You need your own copy of a game. How to open the programs, as they aren't signed by Apple or Microsoft: https://github.com/noctonca/super-holomap#downloading-it"
    echo
    echo "GitHub built these files. To check that: \`gh attestation verify FILE --repo noctonca/super-holomap\`"
} > "$notes"
gh release create "v$version" --target "$(git rev-parse HEAD)" --title "Super Holomap $version" --notes-file "$notes" "$dir"/*.zip "$dir/SHA256SUMS"
