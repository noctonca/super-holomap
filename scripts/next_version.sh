#!/bin/sh
# Prints next=0.1.5, the number for a release of this commit: the file VERSION, and one more than the last release that began
# with it. Prints next= if nothing that goes into a package has changed since the last release. Needs all tags.
set -eu
cd "$(dirname "$0")/.."
line=$(cat VERSION)
echo "$line" | grep -qE '^[0-9]+\.[0-9]+$' || { echo "VERSION isn't like 0.1: $line" >&2; exit 1; }
last=$(git tag --list 'v*' --sort=-v:refname | head -1)
if [ -n "$last" ] && git diff --quiet "$last" HEAD -- . ':!docs' ':!*.md' ':!*_tests.blood' ':!.github' ':!.gitignore' ':!scripts' ':scripts/package.sh' ':!rust' ':!cpp' ':!web'; then
    echo "next="
    exit
fi
n=$(git tag --list "v$line.*" | sed "s/^v$line\.//" | grep -E '^[0-9]+$' | sort -n | tail -1)
echo "next=$line.$((${n:--1} + 1))"
