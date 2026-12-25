git fetch origin claude/p1perf-3465-macrow
git worktree add --detach ../g-bj d5419510646dde8376e8048f73dd2d3b1855dc9c
cd ../g-bj && npm ci && python3 build.py && caffeinate -d -i bash perf/3465/row_3465.sh . ../bj-out > ../bj-out.log 2>&1
cd -
