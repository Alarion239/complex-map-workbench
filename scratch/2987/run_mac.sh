#!/bin/bash
# #2987 Row O: the colour pass's ms a call on this machine, base / cut 1 / cuts 1+2, as shader-source rewrites (no app code
# changed). Run from the checkout's root after `python3 build.py`: bash scratch/2987/run_mac.sh [DPR] [SNAP_EVERY]
# (defaults 2 and 8: a framebuffer snapshot every 8th colour call, about 120 MB of JSON a run at dpr 2)
# Out: scratch/2987/out/*.txt (timings) and the pixel diffs against base (expected: 0 px differ).
set -u
DPR=${1:-2}; EVERY=${2:-8}; D=scratch/2987; O=$D/out; mkdir -p "$O"
S1='__cmwSteps({ ahead: { cost: 1 }, half: false, clock: 50 })'
SQ="(() => { const v = __cmwFigureState().srcView; __cmwSet('srcView', { cx: v.cx, cy: v.cy, s: v.s * 0.25 }); $S1; return 1; })()"
LABS=(def_x1 def_xq pull_x1); SCS=(def def pull); STS=("$S1" "$SQ" "$S1")
run() { # label scene setup variant
  local a=(. --dist dist --dpr "$DPR" --scene "$2" --setup "$3" --snap "$O/$1.$4.snap.json" --snapEvery "$EVERY")
  [ "$4" != base ] && a+=(--rewrite "$D/$4.json")
  echo "=== $1 $4"; node "$D/inv_probe.js" "${a[@]}" 2>&1 | grep -v 'console:' | tee "$O/$1.$4.txt"
}
for i in 0 1 2; do
  for v in base cut1 cut1_2; do run "${LABS[$i]}" "${SCS[$i]}" "${STS[$i]}" "$v"; done
  for v in cut1 cut1_2; do echo "DIFF ${LABS[$i]} $v: $(node $D/snapdiff.js "$O/${LABS[$i]}.base.snap.json" "$O/${LABS[$i]}.$v.snap.json" | tail -1)"; done
done 2>&1 | tee "$O/summary.txt"
