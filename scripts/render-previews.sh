#!/usr/bin/env bash
# Blender batches: one GPU process at a time, a few bikes per process so video memory is released in between.
#   scripts/render-previews.sh glb                            export blender/out/*.glb
#   scripts/render-previews.sh <img-dir> <size> <views> [...] render images (add --colours, --draft, --resume)
cd "$(dirname "$0")/.."
if [ "$1" = glb ]; then ARGS=(--glb); shift; else D="$1"; SZ="$2"; V="$3"; shift 3; ARGS=(--render "$V" --size "$SZ" --img-dir "$D"); fi
FAIL=0
for B in classic-350,bullet-350,goan-classic-350,classic-650 bullet-650,hunter-350,meteor-350,super-meteor-650 shotgun-650,interceptor-650,continental-gt-650,bear-650 scram-440,himalayan-440,himalayan-450 guerrilla-450,himalayan-750; do
  WAIT="${WAIT:-1500}" bash scripts/blender.sh --only $B "${ARGS[@]}" "$@" || FAIL=1
done
exit $FAIL
