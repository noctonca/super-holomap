#!/bin/sh
# Sets up the weekly check on this Mac, or refreshes it: docs/weekly.md. Run it from the checkout you work in, with the
# neighbours it needs (ASSETS, FLADE, LBA1SRC, LBA1RE) and `git config ship.check` set.
# `weekly_install.sh --remove` stops the job and leaves its folder.
set -eu
cd "$(dirname "$0")/.."
home=${WEEKLY_HOME:-$HOME/.local/share/super-holomap/weekly}
label=io.github.noctonca.super-holomap.weekly
plist=$HOME/Library/LaunchAgents/$label.plist
if [ "${1:-}" = --remove ]; then
    launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || :
    rm -f "$plist"
    echo "stopped; $home is still there"
    exit
fi
own=$(git config ship.check) || { echo "set ship.check first" >&2; exit 1; }
full() { (cd "$1" && pwd); }
mkdir -p "$home/logs"
cat > "$home/weekly.env" <<ENV
ASSETS="$(full "${ASSETS:-../assets}")"
FLADE="$(full "${FLADE:-../flade}")"
LBA1SRC="$(full "${LBA1SRC:-../lba1-classic}")"
LBA1RE="$(full "${LBA1RE:-../lba1-re/tools}")"
GITHUB=noctonca/super-holomap
ENV
[ -d "$home/repo" ] || git clone -q "$(git remote get-url origin)" "$home/repo"
[ -d "$home/lba2cc" ] || git clone -q https://github.com/LBALab/lba2-classic-community.git "$home/lba2cc"
git -C "$home/repo" config ship.check "$own"
# The clone is the job's alone, so whatever a stopped run left there goes.
cat > "$home/run" <<RUN
#!/bin/sh
set -e
cd "$home/repo"
git fetch -q --tags origin
git checkout -q -f -B main origin/main
caffeinate -i nice scripts/weekly.sh || caffeinate -i nice scripts/weekly_look.sh
RUN
chmod +x "$home/run"
mkdir -p "$(dirname "$plist")"
cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key><string>$label</string>
    <key>ProgramArguments</key><array><string>$home/run</string></array>
    <key>EnvironmentVariables</key><dict><key>PATH</key><string>$HOME/.local/bin:$HOME/.cargo/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string></dict>
    <key>StartCalendarInterval</key><dict><key>Weekday</key><integer>0</integer><key>Hour</key><integer>10</integer><key>Minute</key><integer>0</integer></dict>
    <key>StandardOutPath</key><string>$home/logs/last.out</string>
    <key>StandardErrorPath</key><string>$home/logs/last.out</string>
</dict>
</plist>
PLIST
plutil -lint -s "$plist"
launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || :
launchctl bootstrap "gui/$(id -u)" "$plist"
echo "every Sunday at 10:00; now: launchctl kickstart gui/$(id -u)/$label"
