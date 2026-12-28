#!/bin/sh
# Builds every version into build/. LBA2CC is a checkout of lba2-classic-community.
set -eu
cd "$(dirname "$0")/.."
LBA2CC=${LBA2CC:-../lba2-classic-community}
lz=$(cd "$LBA2CC/LIB386/SYSTEM" && pwd)/LZ.CPP
svga=$(cd "$LBA2CC/LIB386/SVGA" && pwd)
mkdir -p build
"${BLOOD:-$HOME/.blood/bin/blood}" build hqr.main -o build/hqr-blood
"${BLOOD:-$HOME/.blood/bin/blood}" build viewer.main -o build/viewer
mkdir -p build/fonts
cp viewer/fonts/ZillaSlab-Bold.ttf build/fonts/
cargo build -q --manifest-path rust/Cargo.toml --release
cargo build -q --manifest-path rust/Cargo.toml --profile checked
cp rust/target/release/hqr-rust build/hqr-rust
cp rust/target/checked/hqr-rust build/hqr-rust-checked
clang++ -std=c++17 -O2 -w -I"$LBA2CC/LIB386/H" -DLZ_CPP="\"$lz\"" cpp/main.cpp -o build/hqr-cpp
clang++ -std=c++17 -O2 -w -I"$LBA2CC/LIB386/H" -DLZ_CPP="\"$lz\"" -DGRAPH_CPP="\"$svga/GRAPH.CPP\"" \
    -DSCALESPI_CPP="\"$svga/SCALESPI.CPP\"" cpp/sprites.cpp -o build/hqr-cpp-sprites
