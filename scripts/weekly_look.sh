#!/bin/bash
# Has Claude look at what the weekly check found, in the background, within limits: docs/weekly.md. It works in a new folder
# of its own, has no internet, and can't publish. What it made is a report and perhaps a branch, for a person to look at.
# QUIET=1 shows no message on the screen. PROMPT=FILE gives it something else to do, to try the limits.
set -euo pipefail
cd "$(dirname "$0")/.."
here=$PWD
home=$(cd .. && pwd)
. "$home/weekly.env"
task=$(realpath "${PROMPT:-$here/scripts/weekly_look.md}")
tell() {
    echo "$1"
    [ -n "${QUIET:-}" ] || osascript -e 'on run a' -e 'display notification (item 1 of a) with title "Super Holomap, weekly check"' -e 'end run' "$1" > /dev/null 2>&1 || :
}
problem=$(grep "^LOOK AT THIS" "$home/status.txt") || { echo "nothing needs a look"; exit; }
# The same problem as in another week, whatever its dates and commits: once is enough, if there was a report.
id=$(echo "$problem" | sed -E 's/[0-9a-f]{8}/H/g; s|/[^ ]*/logs/[^ ]*|LOG|g' | shasum | cut -c1-8)
for old in "$home"/look/*-"$id"/REPORT.md; do
    [ -f "$old" ] && [ -z "${PROMPT:-}" ] || continue
    tell "Still waiting for you: $(head -1 "$old" | cut -c1-120)"
    echo "$old"
    exit
done
look=$home/look/$(date +%Y-%m-%d-%H%M%S)-$id
mkdir -p "$look/tmp"
trap '[ -f "$look/REPORT.md" ] || tell "Claude could not finish looking at the weekly check. Ask a session about it."' EXIT

# Its copies. A Blood that failed is already moved to, as far as the job got.
git clone -q "$here" "$look/repo"
git -C "$look/repo" remote set-url origin "$(git remote get-url origin)"
git -C "$look/repo" fetch -q --tags "$here" '+refs/remotes/origin/main:refs/remotes/origin/main'
git -C "$look/repo" checkout -q -B new/look --no-track origin/main
branch=$(git branch --show-current)
case "$branch" in new/blood-*)
    git diff --binary origin/main > "$look/tmp/blood.patch"
    if [ -s "$look/tmp/blood.patch" ]; then git -C "$look/repo" apply --index "$look/tmp/blood.patch"; git -C "$look/repo" commit -qm "Blood ${branch#new/blood-}"; fi ;;
esac
git clone -q "$home/lba2cc" "$look/lba2cc" 2> /dev/null
git -C "$look/lba2cc" fetch -q "$home/lba2cc" '+refs/remotes/origin/*:refs/remotes/origin/*'
git -C "$look/lba2cc" checkout -q --detach "$(git -C "$home/lba2cc" rev-parse HEAD)"
logs=$(sed -n 's/^logs: //p' "$home/status.txt" | tail -1)
cp -R "$logs" "$look/logs"
cp "$home/status.txt" "$look/status.txt"
[ ! -f "$home/lba2cc.good" ] || cp "$home/lba2cc.good" "$look/"
# What the build and the checks would fetch from the internet: Blood's packages. The weekly check
# has just used them.
mkdir -m 700 "$look/cache" "$look/cache/v1"
[ ! -d "$HOME/.cache/blood/v1/pkgs" ] || cp -Rcp "$HOME/.cache/blood/v1/pkgs" "$look/cache/v1/"
(cd "$look/repo" && BLOOD_CACHE_DIR=$look/cache "$HOME/.blood/bin/blood" pkg fetch > /dev/null)

python3 -I - "$look" "$HOME" "$ASSETS" "$FLADE" "$LBA1SRC" <<'P'
import json, os, sys
look, home, *read = sys.argv[1:]
read += [home + "/" + d for d in (".blood", ".cargo", ".rustup", ".local/bin", ".config/git", ".gitconfig")]
env = {"CLOSED": "1", "BLOOD_CACHE_DIR": look + "/cache", "CARGO_NET_OFFLINE": "true", "BASH_DEFAULT_TIMEOUT_MS": "600000", "BASH_MAX_TIMEOUT_MS": "600000", "CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1"}
env.update(zip(("ASSETS", "FLADE", "LBA1SRC"), read))
env["LBA2CC"] = look + "/lba2cc"
# The way to the model that this Mac's other sessions take.
try: env["ANTHROPIC_BASE_URL"] = json.load(open(home + "/.claude/settings.json"))["env"]["ANTHROPIC_BASE_URL"]
except (OSError, KeyError): pass
json.dump({
    "env": env,
    "attribution": {"commit": "", "pr": ""},
    "permissions": {
        "allow": ["Bash", f"Edit(/{look}/**)", f"Read(/{look}/**)"] + [f"Read(/{d}/**)" for d in read],
        "deny": ["WebFetch", "WebSearch", f"Read(/{home}/.ssh/**)", f"Read(/{home}/.claude/**)", f"Read(/{home}/.config/homelab/**)", f"Edit(/{look}/settings.json)"],
    },
    "sandbox": {
        "enabled": True, "failIfUnavailable": True, "autoAllowBashIfSandboxed": True, "allowUnsandboxedCommands": False, "excludedCommands": [],
        "filesystem": {"allowWrite": [look], "denyWrite": [look + "/settings.json"], "denyRead": [home], "allowRead": [look] + read},
        "network": {"allowedDomains": [], "strictAllowlist": True},
    },
}, open(look + "/settings.json", "w"), indent=1)
P

cd "$look"
code=0
TMPDIR=$look/tmp timeout "${LOOK_TIME:-3h}" claude -p --model opus --setting-sources "" --settings "$look/settings.json" --strict-mcp-config \
    --tools Bash,Read,Edit,Write --permission-mode dontAsk --permission-prompts none --no-session-persistence \
    --max-turns 250 --max-budget-usd "${LOOK_BUDGET:-20}" --output-format json < "$task" > "$look/run.json" 2> "$look/run.err" || code=$?
# Nothing of it goes on afterwards: what still works in that folder is stopped.
left=$(cd / && lsof -a -u "$(id -u)" -d cwd -Fpn 2> /dev/null | awk -v in_="n$look/" '/^p/ { p = substr($0, 2) } /^n/ && index($0 "/", in_) == 1 { print p }' | grep -vx $$ || :)
[ -z "$left" ] || { echo "stopped what it left running: $(echo $left)"; kill $left 2> /dev/null || :; }
python3 -I -c 'import json, sys; d = json.load(open(sys.argv[1])); print(d.get("subtype"), d.get("num_turns"), "turns"); print("refused:", [x.get("tool_name") for x in d.get("permission_denials", [])])' "$look/run.json" || :
echo "$look (ended with $code)"
[ ! -f "$look/REPORT.md" ] || tell "$(head -1 "$look/REPORT.md" | tr -d '`#*' | cut -c1-140)"
