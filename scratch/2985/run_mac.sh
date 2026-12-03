#!/bin/bash
# #2985 Mac row: the Landscape glide (tools/glide_perf.js's land scene: the default example, plane 0 -> last -> 0) at x4, x1
# and x1/4 of its srcView, base (today: the carried grids unrefined on the move) against probe (refined every frame at the
# rest budget, the levels a frame late: GLR._lw.rfMove). One build serves both: the probe is switched on by the setup.
# Run from the checkout's root after `python3 build.py`: bash scratch/2985/run_mac.sh [DPR] [REPS]
# (defaults 2 and 3; about 20 minutes). On the charger, nothing else open; one browser at a time (each run is its own).
# Out: scratch/2985/out/<view>.<variant>.{txt,json} and summary.txt; the renderer is the first line of each run's output.
set -u
DPR=${1:-2}; REPS=${2:-3}; D=scratch/2985; O=$D/out; mkdir -p "$O"
# (the glides play live, at a fixed 50 ms of glide a frame, full resolution: the same frames on both sides)
S1='__cmwSteps({ ahead: { cost: 1 }, half: false, clock: 50 });'
PROBE='GLR._lw = Object.assign(GLR._lw || {}, { rfMove: 6e6 });'
LABS=(x4 x1 xq); FS=(4 1 0.25); VARS=(base probe)
setup() { # factor extra
  echo "(() => { const v = __cmwFigureState().srcView; __cmwSet('srcView', { cx: v.cx, cy: v.cy, s: v.s * $1 }); $S1 $2 return 1; })()"
}
for i in 0 1 2; do
  for v in "${VARS[@]}"; do
    extra=''; [ "$v" = probe ] && extra="$PROBE"
    a=(tools/glide_perf.js --dist dist --scenes land --dpr "$DPR" --reps "$REPS" --setup "$(setup "${FS[$i]}" "$extra")"
       --label "${LABS[$i]}.$v" --out "$O/${LABS[$i]}.$v.json")
    echo "=== ${LABS[$i]} $v"
    node "${a[@]}" 2>&1 | grep -v 'console:' | tee "$O/${LABS[$i]}.$v.txt"
  done
done 2>&1 | tee "$O/summary.txt"
# (one line a run: the label, the shown frame interval p50/p95 and the cpu and gpu ms p50/p95 per frame)
for i in 0 1 2; do for v in "${VARS[@]}"; do
  grep -h ' land: ' "$O/${LABS[$i]}.$v.txt" | sed -E 's/^([^ ]+) land: .*shown int ([^ ]+) .*\| (cpu [^|]*)\|.*/\1 | shown \2 | \3/'
done; done | tee -a "$O/summary.txt"
