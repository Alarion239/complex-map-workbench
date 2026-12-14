#!/bin/bash
# #3531 Mac row: svWarmPlots' cost at rest on Metal, per scene and DPR, first with Chrome's Metal cache emptied
# (ci/lib.js clearMetal: the pipelines built from nothing) and then again (the cache as the first run left it).
#   from this branch's checkout, its dist built (python3 build.py): bash perf/3531/row_3531.sh . <out dir>
set -u
REPO=$(cd "$1" && pwd); OUT=$(mkdir -p "$2" && cd "$2" && pwd); HERE=$(cd "$(dirname "$0")" && pwd)
cd "$REPO" || exit 1
git log --oneline -1 > "$OUT/head.txt"
for scene in dh pull def gamma rat zeta; do
  for dpr in 1 2; do
    for pass in cold warm; do
      [ "$pass" = cold ] && node -e "require('./ci/lib').clearMetal('row 3531')"
      node "$HERE/warm_task.js" . --dist dist --scene "$scene" --dpr "$dpr" --json "$OUT/$scene.dpr$dpr.$pass.json" \
        > "$OUT/$scene.dpr$dpr.$pass.txt" 2>&1
      echo "$scene dpr $dpr $pass exit $?: $(grep -E "^$scene dpr" "$OUT/$scene.dpr$dpr.$pass.txt")"
    done
  done
done
for f in "$OUT"/*.txt; do
  case "$(basename "$f")" in head.txt|summary.txt) continue;; esac   # (summary.txt: the file this loop writes)
  echo "== $(basename "$f")"; cat "$f"
done > "$OUT/summary.txt"
echo "summary: $OUT/summary.txt"
