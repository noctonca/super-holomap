# Shared by the scripts: ASSETS holds lba1-gog-dosbox/ and lba2-gog-dosbox/, the games' archives.
cd "$(dirname "$0")/.."
ASSETS=${ASSETS:-../assets}
BLOOD=${BLOOD:-$HOME/.blood/bin/blood}
set -- "$ASSETS"/lba1-gog-dosbox/*.HQR "$ASSETS"/lba2-gog-dosbox/*.HQR
[ -f "$1" ] || { echo "no archives under $ASSETS" >&2; exit 1; }
