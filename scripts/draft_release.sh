#!/bin/sh
# Makes a draft of a release on GitHub, for a tag that is there and the folder with its downloads: draft_release.sh v0.1.0 DIR.
# CI runs it on a tag. Nobody but the owner sees a draft until it is published by hand.
set -eu
cd "$(dirname "$0")/.."
tag=$1; dir=$2
version=$(sed -n 's/^ *version: "\(.*\)"$/\1/p' app/package.blood)
[ "$tag" = "v$version" ] || { echo "The tag is $tag, but app/package.blood says $version." >&2; exit 1; }
(cd "$dir" && $(command -v sha256sum || echo shasum -a 256) -c SHA256SUMS)
gh release create "$tag" --draft --verify-tag --title "Super Holomap $version" --generate-notes \
    --notes "How to open them, as they aren't signed by Apple or Microsoft: https://github.com/noctonca/super-holomap#downloading-it" \
    "$dir"/*.zip "$dir/SHA256SUMS"
