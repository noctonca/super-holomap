#!/bin/bash
# Keeps up with what this project follows: compares it with the newest lba2cc, and moves to the newest Blood if everything
# passes. docs/weekly.md. It runs in a clone of its own, HOME_DIR/repo, which HOME_DIR/run brings up to date first.
# DRY=1 does everything but push. AGAINST=COMMIT takes that lba2cc, BLOOD_TO=X.Y.Z that Blood. QUIET=1 shows no message on the screen.
set -euo pipefail
cd "$(dirname "$0")/.."
repo=$PWD
home=$(cd .. && pwd)
[ -f "$home/weekly.env" ] || { echo "this isn't the weekly job's own clone: no $home/weekly.env" >&2; exit 1; }
. "$home/weekly.env"
unset ONLY CLOSED
export ASSETS FLADE LBA1SRC LBA1RE LBA2CC="$home/lba2cc"
blood=$HOME/.blood/bin/blood
day=$(date +%Y-%m-%d)
logs=$home/logs/$(date +%Y-%m-%d-%H%M%S)
mkdir -p "$logs"
report=$logs/report.txt
wrong=0
ended=

say() { echo "$*" | tee -a "$report"; }
bad() { wrong=1; say "LOOK AT THIS: $*"; }
stop() { bad "$*"; ended=1; exit 1; }
finish() {
    [ -n "$ended" ] || bad "the job stopped in the middle; the last log is $(ls -t "$logs" | grep -v report | head -1)"
    say "logs: $logs"
    cp "$report" "$home/status.txt"
    if [ "$wrong" = 1 ]; then text="Something differs. Claude is looking at it and will report"; else text=$(sed -n 2p "$report"); fi
    [ -n "${QUIET:-}" ] || osascript -e 'on run a' -e 'display notification (item 1 of a) with title "Super Holomap, weekly check"' -e 'end run' "$text" > /dev/null 2>&1 || :
    rmdir "$home/running"
}
# What a run left that was cut off goes after half a day.
find "$home/running" -maxdepth 0 -mmin +720 -exec rmdir {} \; 2>/dev/null || :
mkdir "$home/running" 2>/dev/null || { echo "it is running already, or was cut off: $home/running" >&2; exit 1; }
trap finish EXIT
echo "Super Holomap, weekly check of $day" > "$report"

# A log of its own for each step.
step() { local name=$1; shift; echo "$name"; "$@" > "$logs/$name.log" 2>&1; }
# Every check, or those named. Nothing may be left out for want of a file.
checks() { scripts/build.sh && scripts/verify.sh && [ -f build/page/viewer.wasm ]; }
left_out() { grep -h "^not checked" "$logs/$1.log" | sort -u || :; }
failed_parts() { sed -n 's/^failed: *//p' "$logs/$1.log" | tail -1; }

# lba2cc: the newest against the last one that matched.
follow_lba2cc() {
    local good new parts culprit
    git -C "$LBA2CC" fetch -q origin
    new=$(git -C "$LBA2CC" rev-parse "${AGAINST:-origin/main}")
    good=$(cat "$home/lba2cc.good" 2>/dev/null || :)
    git -C "$LBA2CC" checkout -q --detach "$new"
    if step lba2cc-new checks; then
        echo "$new" > "$home/lba2cc.good"
        say "lba2cc: everything matches ${new:0:8}${good:+, $(git -C "$LBA2CC" rev-list --count "$good..$new") commits after the last check}."
        [ -z "$(left_out lba2cc-new)" ] || bad "$(left_out lba2cc-new)"
        names "$new"
        return
    fi
    parts=$(failed_parts lba2cc-new)
    if [ -z "$good" ]; then stop "lba2cc ${new:0:8} doesn't match (${parts:-its build}), and there is no earlier one to compare with."; fi
    git -C "$LBA2CC" checkout -q --detach "$good"
    if ! step lba2cc-last-good checks; then
        parts=$(failed_parts lba2cc-last-good)
        stop "the checks fail with the lba2cc that passed before too (${good:0:8}): ${parts:-the build}. So it is this computer or this project, not lba2cc."
    fi
    culprit=$(find_commit "$good" "$new" "$parts") || culprit="not found, see find-commit.log"
    bad "lba2cc ${new:0:8} differs in: ${parts:-its build}. Since: $culprit. If that was meant, the check needs the old way; if not, one of the two has a bug."
    git -C "$LBA2CC" checkout -q --detach "$good"
    names "$new"
}

# Which commit it was. One that doesn't build is passed over, unless that is what is looked for.
find_commit() {
    cat > "$logs/try.sh" <<TRY
cd "$repo"
scripts/build.sh || exit $([ -n "$3" ] && echo 125 || echo 1)
[ -z "$3" ] || ONLY="$3" scripts/verify.sh || exit 1
TRY
    (
        cd "$LBA2CC"
        git bisect start --first-parent "$2" "$1" -- LIB386 SOURCES docs/SCENES.md
        git bisect run sh "$logs/try.sh"
    ) > "$logs/find-commit.log" 2>&1 || :
    local found
    found=$(sed -n 's/^\([0-9a-f]\{40\}\) is the first .*bad.* commit.*/\1/p' "$logs/find-commit.log")
    git -C "$LBA2CC" bisect reset > /dev/null 2>&1 || :
    [ -n "$found" ] && git -C "$LBA2CC" log -1 --format='%h %s' "$found"
}

# What the engines call things goes into the server for agents.
names() {
    git -C "$LBA2CC" show "$1:SOURCES/COMMON.H" > "$logs/COMMON.H"
    python3 -I scripts/engine_names.py "$LBA1SRC/SOURCES/COMMON.H" "$logs/COMMON.H" > "$logs/names.blood"
    cmp -s "$logs/names.blood" agent/names.blood || bad "lba2cc has other names for orders now: $logs/names.blood is what agent/names.blood should be."
}

# Blood: onto a branch, through every check here and at GitHub, then to main.
follow_blood() {
    local now new branch
    now=$(sed -n 's/.*toolchain: "\([0-9.]*\)".*/\1/p' workspace.blood)
    new=${BLOOD_TO:-$(gh release view -R anomalyco/blood --json tagName --jq .tagName | sed 's/^v//')}
    [[ $new =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { stop "an odd version of Blood: $new"; }
    if [ "$(printf '%s\n%s\n' "$now" "$new" | sort -V | tail -1)" = "$now" ]; then say "Blood: $now is still the newest."; return; fi
    branch=new/blood-$new
    cp build/hqr-blood "$logs/hqr-old"
    git checkout -q -B "$branch"
    if ! step blood-upgrade upgrade "$now" "$new"; then stop "Blood $new: the upgrade itself failed. Staying at $now."; fi
    rm -f build/toolkit.js
    if ! step blood-checks checks; then
        if [ -f build/toolkit.js ] && ! cmp -s build/toolkit.js web/page/toolkit.js; then say "The toolkit changed what the page reads of it, see docs/web.md."; fi
        stop "Blood $new doesn't pass: $(failed_parts blood-checks). Staying at $now."
    fi
    [ -z "$(left_out blood-checks)" ] || { stop "Blood $new: $(left_out blood-checks). Staying at $now."; }
    cp "$logs/hqr-old" build/hqr-old
    if ! step blood-speed faster_or_same; then stop "Blood $new makes it slower: $logs/blood-speed.log. Staying at $now."; fi
    ! step blood-table table_exported || say "Blood $new exports the page's table of functions by itself: scripts/wasm-ld.sh can go."
    git add workspace.blood package.lock README.md .github/blood.sha256
    [ -z "$(git diff --name-only -- '*.blood')" ] || git add -u -- '*.blood'
    git commit -qm "Blood $new"
    [ -z "$(git status --porcelain)" ] || { stop "Blood $new: files are left over: $(git status --porcelain | tr '\n' ' ')"; }
    if [ -n "${DRY:-}" ]; then say "Blood: $new passes everything here. Nothing was pushed, as asked."; return; fi
    if ! step blood-private private; then stop "the check for what must not be published fails. Nothing was pushed."; fi
    if ! step blood-github at_github "$branch"; then stop "Blood $new passes here, but not at GitHub on the branch $branch. Staying at $now."; fi
    git checkout -q main
    git merge -q --ff-only "$branch"
    if ! step blood-ship scripts/ship.sh; then stop "Blood $new passed, but publishing it stopped: $logs/blood-ship.log."; fi
    git push -q origin --delete "$branch" || :
    if ! step blood-release wait_for "$(git rev-parse HEAD)" main; then stop "Blood $new is on main, but GitHub's build of it failed: no release."; fi
    say "Blood: moved from $now to $new, published as $(gh release view -R "$GITHUB" --json tagName --jq .tagName)."
}
upgrade() {
    local sums file
    "$blood" toolchain install "$2" || return 1
    # The lock first: rewrite wants it to be the new version's.
    sed -i '' "s/toolchain: \"${1//./\\.}\"/toolchain: \"$2\"/" workspace.blood
    [ "$("$blood" --version | cut -d' ' -f2)" = "$2" ] || return 1
    "$blood" pkg lock || return 1
    "$blood" rewrite --from "$1" --to "$2" --apply --allow-dirty || return 1
    "$blood" pkg lock || return 1
    sed -i '' "s|(https://github.com/anomalyco/blood) ${1//./\\.},|(https://github.com/anomalyco/blood) $2,|; s|/blood/blob/v${1//./\\.}/|/blood/blob/v$2/|" README.md
    sums=$(gh release download "v$2" -R anomalyco/blood -p SHA256SUMS.txt -O -) || return 1
    : > "$logs/blood.sha256"
    for file in macos-arm64.tar.gz windows-x86_64.zip linux-x86_64.tar.gz; do
        echo "$sums" | grep -E "^[0-9a-f]{64}  blood-${2//./\\.}-$file\$" >> "$logs/blood.sha256" || return 1
    done
    curl -fsSL --retry 3 -o "$logs/install-$2.ps1" "https://raw.githubusercontent.com/anomalyco/blood/v$2/tools/install/install.ps1" || return 1
    (cd "$logs" && shasum -a 256 "install-$2.ps1") >> "$logs/blood.sha256" || return 1
    cp "$logs/blood.sha256" .github/blood.sha256
}
# Old and new take turns. A tenth slower is too much.
faster_or_same() {
    RUNS=5 EXTRA=old scripts/bench.sh | tee "$logs/speed.txt"
    awk '$1 == "blood" { new = $2 } $1 == "old" { old = $2 } END { exit !(old > 0 && new >= old * 0.9) }' "$logs/speed.txt"
}
# Whether the page would do without scripts/wasm-ld.sh.
table_exported() {
    sed 's|BLOOD_WASM_LD="$PWD/scripts/wasm-ld.sh"|BLOOD_WASM_LD="$WASM_LD"|; s|build/page|build/page-plain|g' scripts/page.sh > scripts/page-plain.sh
    local ok=0
    { mkdir -p build/page-plain && sh scripts/page-plain.sh && node -e '
        const m = new WebAssembly.Module(require("fs").readFileSync("build/page-plain/viewer.wasm"))
        process.exit(WebAssembly.Module.exports(m).some(e => e.kind === "table") ? 0 : 1)'; } || ok=1
    rm -rf scripts/page-plain.sh build/page-plain
    return $ok
}
private() { sh -c "$(git config ship.check)" > "$logs/private.txt" 2>&1 && ! grep -q SKIPPED "$logs/private.txt"; }
at_github() { git push -f origin "$1" && wait_for "$(git rev-parse HEAD)" "$1"; }
wait_for() {
    local run=
    for _ in $(seq 30); do
        run=$(gh run list -R "$GITHUB" --workflow build.yml --branch "$2" --commit "$1" -L 1 --json databaseId --jq '.[].databaseId')
        [ -z "$run" ] || break
        sleep 10
    done
    [ -n "$run" ] && gh run watch "$run" -R "$GITHUB" --exit-status --interval 30
}

# Not behind an "if" or "||", where bash would go on after an error.
follow_lba2cc
follow_blood
ended=1
exit "$wrong"
