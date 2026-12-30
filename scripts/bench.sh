#!/bin/sh
# Unpacks every packed entry of both games from memory. The programs take turns, one at a time, so
# that a busy moment on the machine hits them all. RUNS turns of 6 rounds; each turn's first round
# is warm-up and is dropped.
set -eu
. "$(dirname "$0")/common.sh"
RUNS=${RUNS:-10}
tmp=$(mktemp -d "${TMPDIR:-/tmp}/holomap.XXXXXX"); trap 'rm -rf "$tmp"' EXIT
run=0
while [ $run -lt "$RUNS" ]; do
    for v in cpp rust rust-checked blood ${EXTRA:-}; do
        ./build/hqr-$v bench 6 "$@" | awk 'NR==1 {b=$2} NR>2 {print b, $2}' >> "$tmp/$v"
    done
    run=$((run + 1))
done
printf '%-14s %8s %8s %8s\n' version median best worst
for v in cpp rust rust-checked blood ${EXTRA:-}; do
    awk '{printf "%.1f\n", $1 / $2 * 1000}' "$tmp/$v" | sort -n |
        awk -v v=$v '{a[NR]=$1} END {printf "%-14s %8.0f %8.0f %8.0f  MB/s\n", v, a[int((NR+1)/2)], a[NR], a[1]}'
done
