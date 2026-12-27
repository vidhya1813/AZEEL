#!/usr/bin/env bash
# Runs the headless builder and waits for its log to finish. Set BLENDER to your executable if needed.
set -u
ROOT="$(cd "$(dirname "$0")/.." && { pwd -W 2>/dev/null || pwd; })"
BL="${BLENDER:-$LOCALAPPDATA/Microsoft/WindowsApps/blender-launcher.exe}"
LOG="${LOG:-$ROOT/blender/build.log}"; rm -f "$LOG"
for f in geo parts build_bikes; do python -c "import ast,sys; ast.parse(open(sys.argv[1],encoding='utf8').read(), sys.argv[1])" "$ROOT/blender/$f.py" || exit 1; done
"$BL" --background --factory-startup --python "$ROOT/blender/build_bikes.py" -- --root "$ROOT" --log "$LOG" "$@" >/dev/null 2>&1
for i in $(seq 1 "${WAIT:-300}"); do
  tail -1 "$LOG" 2>/dev/null | grep -qE '^(DONE|FAILED)' && break
  [ "$i" -ge 40 ] && [ ! -s "$LOG" ] && { echo "Blender never started logging" >&2; exit 1; }
  sleep 1
done
cat "$LOG"; tail -1 "$LOG" | grep -q '^DONE'
