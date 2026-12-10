#!/bin/bash
# #3420 Mac row: the carried colour pass shaded lazily (IX_LAZY, the default) against shaded on admission
# (GLR.setLazyShade(false)), pull and def, DPR 1 and 2, on the PR's head.
#   from this branch's checkout, its dist built (python3 build.py): bash perf/3420/row_3420.sh . <out dir>
# Per scene and DPR: two alternating passes eager, lazy (the first with every 4th colour call's frame kept, --snap),
# each colour call timed alone (inv_probe.js: a 1-px readPixels before and after), then the two kept sets compared
# (snapdiff_loc.js: pixels apart, the largest level, where, and a crop of the worst frame), one file a kept frame; the
# kept frames' folders are deleted after their diff. Expect about 30 min.
set -u
REPO=$(cd "$1" && pwd); OUT=$(mkdir -p "$2" && cd "$2" && pwd); HERE=$(cd "$(dirname "$0")" && pwd)
cd "$REPO" || exit 1
git log --oneline -1 > "$OUT/head.txt"
S='__cmwSteps({ ahead: { cost: 1 }, half: false, clock: 50 })'
for scene in pull def; do
  for dpr in 1 2; do
    tag="$scene.dpr$dpr"
    for pass in 1 2; do
      for mode in eager lazy; do
        set_="$S"; [ "$mode" = eager ] && set_="(GLR.setLazyShade(false), $S)"
        snap=(); [ "$pass" = 1 ] && snap=(--snap "$OUT/$tag.$mode.snap")
        node "$HERE/inv_probe.js" . --dist dist --dpr "$dpr" --scene "$scene" --setup "$set_" "${snap[@]}" \
          --json "$OUT/$tag.$mode.p$pass.json" > "$OUT/$tag.$mode.p$pass.txt" 2>&1
        echo "$tag $mode pass $pass exit $?: $(grep -E 'colour total' "$OUT/$tag.$mode.p$pass.txt")"
      done
    done
    node "$HERE/snapdiff_loc.js" "$OUT/$tag.eager.snap" "$OUT/$tag.lazy.snap" \
      --crop "$OUT/$tag.worst.png" > "$OUT/$tag.diff.txt" 2>&1
    echo "$tag diff: $(head -1 "$OUT/$tag.diff.txt")"
    du -sh "$OUT/$tag.eager.snap" "$OUT/$tag.lazy.snap" | tr "\n" " "; echo; rm -rf "$OUT/$tag.eager.snap" "$OUT/$tag.lazy.snap"
  done
done
# the summary: each run's renderer line, its colour ms per frame and per call by segment; each diff's first lines
for f in "$OUT"/*.p?.txt; do echo "== $(basename "$f")"; grep -E 'renderer|ms/call|colour total' "$f"; done > "$OUT/summary.txt"
for f in "$OUT"/*.diff.txt; do echo "== $(basename "$f")"; head -12 "$f"; done >> "$OUT/summary.txt"
echo "summary: $OUT/summary.txt"
