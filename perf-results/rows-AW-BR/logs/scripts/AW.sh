git fetch origin claude/glideperf-3420-macrow
git worktree add --detach ../g-aw ae3da5d5c29dda02d22407f8b12ec3dc44a00b1d
cd ../g-aw && npm ci && python3 build.py
caffeinate -d -i bash perf/3420/row_3420.sh . ../aw-out > ../aw-out.log 2>&1
cd -
