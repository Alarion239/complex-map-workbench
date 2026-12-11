#!/bin/bash
# Mac row for #3115 (the twentieths' fix-ups for a glide's frames in motion): base against head on one machine, interleaved,
# frozen frames and glide p95, ζ and Γ at x1, x4 and x1/4, dpr 1 and 2, three rounds. Writes JSON and a log into OUTDIR; run it
# from a clone that has both commits (git fetch origin first). Nothing is raised or recorded: the ratchet is read only.
#
#   tools/mac_row_3115.sh OUTDIR
#   BASE=<sha> HEAD=<sha> ROUNDS=3 DPRS="1 2" SCENES=zalone,... REDRAWS=16 PERF_REPS=3 tools/mac_row_3115.sh OUTDIR   (the defaults)
#
# base = integration before the PR (the build has no twentieths: a glide in motion draws none); head = the PR. The frozen frame
# (tools/glide_frozen.js): the glide held at u 0.5 and redrawn REDRAWS times, each timed to the GPU's readPixels; the base is
# drawn with `fix: false` (no fix-up, as it draws in motion), the head with `fix: 'motion'` (the nearest twentieth's, all 21 made first).
# The glide p95 (tools/glide_perf.js): the shown interval of a played glide, the head once its 21 twentieths are made.
set -euo pipefail
OUT=${1:?usage: tools/mac_row_3115.sh OUTDIR}
BASE=${BASE:-fcab52388}; HEAD=${HEAD:-8e04011e7}; ROUNDS=${ROUNDS:-3}; DPRS=${DPRS:-"1 2"}
SCENES=${SCENES:-zalone,zalone4,zalone025,gamma,gamma4,gamma025}; REDRAWS=${REDRAWS:-16}; PERF_REPS=${PERF_REPS:-3}
ROOT=$(git rev-parse --show-toplevel)
mkdir -p "$OUT"
W=$(mktemp -d)
cleanup() { git -C "$ROOT" worktree remove --force "$W/base" 2>/dev/null || true; git -C "$ROOT" worktree remove --force "$W/head" 2>/dev/null || true; }
trap cleanup EXIT
git -C "$ROOT" worktree add --detach "$W/base" "$BASE" >/dev/null
git -C "$ROOT" worktree add --detach "$W/head" "$HEAD" >/dev/null
# (a fresh worktree has none of the clone's untracked installs: node_modules and vendor/ are linked from it)
for s in base head; do
  for d in node_modules vendor; do [ -e "$ROOT/$d" ] && [ ! -e "$W/$s/$d" ] && ln -s "$ROOT/$d" "$W/$s/$d"; done
  (cd "$W/$s" && python3 build.py > "$OUT/build-$s.log" 2>&1)
done
cd "$ROOT"
for rep in $(seq 1 "$ROUNDS"); do
  for dpr in $DPRS; do
    for side in base head; do   # (alternating the order each round would be fairer on a drifting machine: swap on even rounds)
      s=$side; if [ $((rep % 2)) -eq 0 ]; then [ "$side" = base ] && s=head || s=base; fi
      fix=false; setup="__cmwSteps({ T: 1 }), 1"; until=""
      if [ "$s" = head ]; then fix=motion; until='__cmwSvFixQ().keys >= 21'; fi
      node tools/glide_frozen.js --dist "$W/$s/dist" --scenes "$SCENES" --scales 1 --u 0.5 --fix $fix --dpr "$dpr" --redraws "$REDRAWS" --label "$s-dpr$dpr-r$rep" --out "$OUT/frozen-$s-dpr$dpr-r$rep.json" | tee -a "$OUT/frozen.log"
      if [ -n "$until" ]; then
        node tools/glide_perf.js --dist "$W/$s/dist" --scenes "$SCENES" --reps "$PERF_REPS" --dpr "$dpr" --setup "$setup" --until "$until" --label "$s-dpr$dpr-r$rep" --out "$OUT/perf-$s-dpr$dpr-r$rep.json" | tee -a "$OUT/perf.log"
      else
        node tools/glide_perf.js --dist "$W/$s/dist" --scenes "$SCENES" --reps "$PERF_REPS" --dpr "$dpr" --setup "$setup" --label "$s-dpr$dpr-r$rep" --out "$OUT/perf-$s-dpr$dpr-r$rep.json" | tee -a "$OUT/perf.log"
      fi
    done
  done
done
# the glide ratchet's counters on the head, read only (a rise is expected: it says so and exits 1)
if [ -z "${NO_RATCHET:-}" ]; then (cd "$W/head" && node ci/glide_ratchet.js run --scenes gamma,zeta --check) > "$OUT/ratchet.log" 2>&1 || true; fi
echo "done: $OUT (frozen.log, perf.log, ratchet.log, the JSON per round)"
