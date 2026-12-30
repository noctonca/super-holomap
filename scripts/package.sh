#!/bin/sh
# Builds the program for the system this runs on, a Mac or Windows with Git's shell, and packs it for downloading into
# build/package, with its checksum. The server for AI agents is with it, and on Windows the unpacker for HQR.
# VERSION=0.1.5 is the number of a release; without it the package is called 0.1-dev, by the file VERSION.
set -eu
cd "$(dirname "$0")/.."
BLOOD=${BLOOD:-$HOME/.blood/bin/blood}
BLOOD_LICENSE=${BLOOD_LICENSE:-$HOME/.blood/default/LICENSE}
version=${VERSION:-$(cat VERSION)-dev}
case "$version" in *[!0-9A-Za-z.-]* | "") echo "not a version: $version" >&2; exit 1 ;; esac
out=$PWD/build/package
rm -rf "$out"
mkdir -p "$out"
# Put together outside of this folder: with the app's links in it, Blood would no longer check the project.
tmp=$(mktemp -d)
cp version.blood "$tmp/version.blood"
root=$PWD
trap 'cp "$tmp/version.blood" "$root/version.blood"; rm -rf "$tmp"' EXIT
sed "s/\"dev\"/\"$version\"/" "$tmp/version.blood" > version.blood
grep -q "\"$version\"" version.blood
top="$tmp/Super Holomap"
mkdir -p "$top/licences"
cp LICENSE "$top/licences/LICENSE.txt"
cp viewer/fonts/OFL.txt "$top/licences/OFL.txt"
cp smacker/libsmacker/COPYING.txt "$top/licences/LIBSMACKER-LICENSE.txt"
cp cpp/opl3/LICENSE "$top/licences/OPL3-LICENSE.txt"
# Part of Blood's own library is in the program, and in that is some of others'.
cp "$BLOOD_LICENSE" "$top/licences/BLOOD-LICENSE.txt"
cp "$(dirname "$BLOOD_LICENSE")/THIRD-PARTY-NOTICES.md" "$top/licences/BLOOD-THIRD-PARTY-NOTICES.md"
cp "$(dirname "$BLOOD_LICENSE")/UNICODE-LICENSE.txt" "$top/licences/UNICODE-LICENSE.txt"
about() {
    cat <<END
Super Holomap $version

$1

No game files are included: it asks for the folder of your own copy of Little Big Adventure 1 or 2.
This program isn't signed by Apple or Microsoft, so your system warns before it runs the first time. What to do then:
https://github.com/noctonca/super-holomap#downloading-it

It is free software under the GPL-2.0, and parts of it under the licences in the folder "licences".
Its source: https://github.com/noctonca/super-holomap, commit $(git rev-parse HEAD)
END
}
case "$(uname -s)" in
Darwin)
    file=Super-Holomap-macos-arm64.zip
    inside="$top/Super Holomap.app/Contents"
    mkdir -p "$inside/MacOS" "$inside/Resources/fonts" "$inside/Resources/names"
    "$BLOOD" build app.main -o "$inside/MacOS/super-holomap"
    # The program looks beside itself for these. Signing wants nothing but programs there, so there are links.
    cp viewer/fonts/ZillaSlab-Bold.ttf "$inside/Resources/fonts/"
    # A link to an empty folder would be refused as well.
    echo "Names for LBA2's rooms can go here, as lba2-scenes.txt: a line for each, with the scene's number, a tab and the name." > "$inside/Resources/names/ABOUT.txt"
    ln -s ../Resources/fonts "$inside/MacOS/fonts"
    ln -s ../Resources/names "$inside/MacOS/names"
    cp app/icon.icns "$inside/Resources/"
    cp -R "$top/licences" "$inside/Resources/"
    oldest=$(otool -l "$inside/MacOS/super-holomap" | awk '$1 == "minos" { print $2 }')
    [ -n "$oldest" ]
    cat > "$inside/Info.plist" <<END
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>CFBundleDevelopmentRegion</key><string>en</string>
    <key>CFBundleExecutable</key><string>super-holomap</string>
    <key>CFBundleIconFile</key><string>icon</string>
    <key>CFBundleIdentifier</key><string>io.github.noctonca.super-holomap</string>
    <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
    <key>CFBundleName</key><string>Super Holomap</string>
    <key>CFBundlePackageType</key><string>APPL</string>
    <key>CFBundleShortVersionString</key><string>${version%-dev}</string>
    <key>CFBundleVersion</key><string>${version%-dev}</string>
    <key>LSApplicationCategoryType</key><string>public.app-category.entertainment</string>
    <key>LSMinimumSystemVersion</key><string>$oldest</string>
    <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
END
    plutil -lint -s "$inside/Info.plist"
    codesign --force --sign - "$top/Super Holomap.app"
    codesign --verify --strict --deep "$top/Super Holomap.app"
    "$BLOOD" build agent.main -o "$top/super-holomap-mcp"
    codesign --force --sign - "$top/super-holomap-mcp"
    about "Open \"Super Holomap\". It needs macOS $oldest or newer and an Apple silicon Mac.
super-holomap-mcp is for AI agents: https://github.com/noctonca/super-holomap/blob/main/docs/mcp.md" > "$top/READ ME.txt"
    ditto -c -k --norsrc --keepParent "$top" "$out/$file"
    ;;
MINGW* | MSYS*)
    file=Super-Holomap-windows-x86_64.zip
    # Blood has a program ask for VCRUNTIME140.dll, which isn't part of Windows: somebody without Visual Studio's files would
    # only see that it is missing. The linker takes what is named here first, and this library puts the same into the program.
    export LINK=libvcruntime.lib
    "$BLOOD" build hqr.main -o "$top/hqr.exe"
    "$BLOOD" build app.main -o "$top/super-holomap.exe"
    "$BLOOD" build agent.main -o "$top/super-holomap-mcp.exe"
    mkdir "$top/fonts"
    cp viewer/fonts/ZillaSlab-Bold.ttf "$top/fonts/"
    # AVX2 is what Blood takes for granted on this system unless told otherwise.
    about "Open super-holomap.exe, and leave the folder \"fonts\" beside it.
hqr.exe unpacks HQR, the games' archives: open a terminal here and type  .\\hqr.exe list FILE
super-holomap-mcp.exe is for AI agents: https://github.com/noctonca/super-holomap/blob/main/docs/mcp.md
It needs 64-bit Windows 10 or 11 and a processor with AVX2, as most have had since about 2013 to 2015." | sed 's/$/\r/' > "$top/READ ME.txt"
    (cd "$tmp" && 7z a -tzip -bso0 "$file" "Super Holomap" && mv "$file" "$out/")
    ;;
*) echo "There is no package for $(uname -s)." >&2; exit 1 ;;
esac
cd "$out"
$(command -v sha256sum || echo shasum -a 256) "$file" > SHA256SUMS
cat SHA256SUMS
