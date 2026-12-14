#!/bin/bash
# #3465 / PR #3485 Mac row: the fading copies' depth pass by cover and their colour pass (depth EQUAL) on Metal, at DPR 1
# and 2 (perf/3465/copies_blend.js). Exits 0 with OUT/summary.txt whatever the cases read.
#   from this branch's checkout, its dist built (python3 build.py): bash perf/3465/row_3465.sh . <out dir>
set -u
REPO=$(cd "$1" && pwd); OUT=$(mkdir -p "$2" && cd "$2" && pwd); HERE=$(cd "$(dirname "$0")" && pwd)
cd "$REPO" || exit 1
git log --oneline -1 > "$OUT/head.txt"
for dpr in 1 2; do
  node "$HERE/copies_blend.js" . --dist dist --dpr "$dpr" --out "$OUT" > "$OUT/run.dpr$dpr.log" 2>&1
  echo "dpr $dpr exit $?"
done
{ cat "$OUT/head.txt"; for dpr in 1 2; do echo "== dpr $dpr"; cat "$OUT/dpr$dpr.txt" 2>/dev/null || tail -20 "$OUT/run.dpr$dpr.log"; done; } > "$OUT/summary.txt"
echo "summary: $OUT/summary.txt"
exit 0
