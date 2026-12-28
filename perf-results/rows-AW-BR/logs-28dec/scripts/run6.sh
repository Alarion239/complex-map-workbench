#!/bin/zsh
# #2787's 25 Dec rows, run when the laptop is free: BK (8046727030, in BQ's worktree), AS (7531641784), row 6 (8046719174,
# #1882's quality baseline; pushes claude/quality-baseline-1882), in the order of the 24 Dec decision (8046651552).
# Before each row: the laptop free (no input for 900 s, the user's Chrome closed, on AC, lid open), and no new or edited
# comment on #2787 since the 25 Dec post (else HOLD until the agent writes go-<row> or skip-<row>).
S=<scratchpad>/q6
D=~/Code/complex-map-workbench
M=$S/logs/master.log; W=$S/logs/watch.log
SEQ=0
pw() { pmset -g batt | awk -F"'" '/drawing from/ {s=$2} /InternalBattery/ {match($0, /[0-9]+%; [a-z ]+/); b=substr($0, RSTART, RLENGTH)} END {print s ", " b}'; }
userchrome() { ps -Ao command | grep -c '^/Applications/Google Chrome.app/Contents/MacOS/Google Chrome$'; }
idle() { ioreg -c IOHIDSystem | awk '/HIDIdleTime/ {print int($NF/1000000000); exit}'; }
lid() { ioreg -r -k AppleClamshellState -d 4 | awk -F'= ' '/AppleClamshellState/ {print $2; exit}'; }
ac() { pmset -g batt | grep -q "AC Power" && echo 1 || echo 0; }
FREE_S=900
free_now() { [ "$(idle)" -ge $FREE_S ] && [ "$(ac)" = 1 ] && [ "$(lid)" = No ]; }
wait_free() {
  free_now && return
  echo "  PAUSE before $1 $(date +%T): laptop in use (idle $(idle) s, user chrome $(userchrome), $(pw), lid closed $(lid))" >> $M
  until free_now; do sleep 30; done
  echo "  FREE $(date +%T): idle $(idle) s, going on with $1" >> $M
}
# comments on #2787 created or edited since the 25 Dec post (8061055830), less the ones the agent has cleared
newc() { gh api 'repos/Alarion239/complex-map-workbench/issues/2787/comments?since=2026-12-25T08:31:00Z&per_page=100' --jq '.[] | select(.id != 8061055830) | "\(.id)@\(.updated_at)"' 2>/dev/null > $S/newc.txt || { echo ERR; return; }
  grep -v -x -F -f $S/seen.txt $S/newc.txt | tr '\n' ' '; }
touch $S/seen.txt
check_issue() { # name
  local n
  while true; do
    n=$(newc)
    [ "$n" = ERR ] && { echo "  WARN $(date +%T): could not read #2787 before $1; going on" >> $M; return 0; }
    [ -z "$n" ] && return 0
    echo "  HOLD before $1 $(date +%T): new or edited comments on #2787: $n; waiting for $S/go-$1 or $S/skip-$1" >> $M
    until [ -f $S/go-$1 ] || [ -f $S/skip-$1 ]; do sleep 30; done
    [ -f $S/skip-$1 ] && { echo "  SKIP $1 $(date +%T): the agent skipped it after the HOLD" >> $M; return 1; }
    echo "  GO $1 $(date +%T)" >> $M; cat $S/newc.txt >> $S/seen.txt; rm -f $S/go-$1
  done
}
foreign() { pgrep -fl 'tools/glide_perf.js|tools/glide_attrib.js|ci/browser.js|tools/first_visit|run_quality.js|cdpd.js|mac_row_|row_3' ; }
run() { # name
  local name=$1 scr=$S/sh/$1.sh
  wait_free $name
  check_issue $name || return
  wait_free $name
  SEQ=$((SEQ+1)); local L=$S/logs/runs/$(printf %02d $SEQ)-$name.log
  for i in {1..90}; do f=$(foreign); [ -z "$f" ] && break; [ $i = 1 ] && echo "  WAIT $name: another measurement is running: $(echo $f | head -2 | tr '\n' ' ')" >> $M; sleep 10; done
  local p=$(lsof -nP -iTCP:8793 -sTCP:LISTEN 2>/dev/null | awk 'NR==2 {print $1, $2}'); [ -n "$p" ] && echo "  WARN port 8793 in use before $name: $p" >> $M
  local t0=$(date +%s)
  echo "START $(printf %02d $SEQ) $name $(date +%T) [$(pw); idle $(idle) s; user chrome $(userchrome); free $(df -h /Users | awk 'NR==2 {print $4}')]" >> $M
  { echo "\$ cd $D"; sed 's/^/$ /' $scr; echo "# start $(date '+%F %T') [$(pw)]"; } > $L
  (cd $D && caffeinate -d -i -m -s bash $scr) >> $L 2>&1; local rc=$?
  echo "# end $(date '+%F %T') rc $rc [$(pw)]" >> $L
  grep -E 'ERROR|Error|FAIL|rror:|not found|Unknown|unknown|timeout|Timeout|fatal' $L | grep -v '^\$' | head -5 | sed "s/^/  ERR $name: /" >> $M
  # the lowest idle the watch saw during the row, read from its idle= field only
  local mi=$(awk -v t0=$t0 '$1 >= t0 {for (i = 1; i <= NF; i++) if ($i ~ /^idle=/) {v = substr($i, 6) + 0; if (m == "" || v < m) m = v}} END {print (m == "" ? -1 : m)}' $W)
  local mc=$(awk -v t0=$t0 '$1 >= t0 {for (i = 1; i <= NF; i++) if ($i ~ /^chrome=/) {v = substr($i, 8) + 0; if (v > m) m = v}} END {print m + 0}' $W)
  [ "$mi" -ge 0 ] && [ "$mi" -lt 120 ] && echo "  WARN user input during $name: idle fell to $mi s" >> $M
  [ "$mc" -gt 0 ] && echo "  NOTE the user's Chrome was open during $name (allowed 27 Dec)" >> $M
  echo "END $(printf %02d $SEQ) $name rc=$rc $(date +%T) [$(pw); idle $(idle) s; user chrome $(userchrome)]" >> $M
}
( while true; do echo "$(date +%s) $(date +%T) idle=$(idle) chrome=$(userchrome) ac=$(ac) lid=$(lid) [$(pw)]"; sleep 30; done ) >> $W 2>&1 &
WATCH=$!
trap 'kill $WATCH 2>/dev/null' EXIT
echo "WAITING $(date '+%F %T') for the laptop to be free (no input for $FREE_S s, on AC, lid open; the user's Chrome may be open: allowed 27 Dec)" >> $M
wait_free BEGIN
for i in {1..60}; do c=$(ps -Ao pcpu,comm | awk '/mds|mdworker/ {s+=$1} END {print int(s)}'); [ "$c" -lt 15 ] && break; sleep 10; done
echo "BEGIN $(date '+%F %T') spotlight cpu $c [$(pw)]" >> $M
for r in BK AS Q6; do run $r; done
echo "== ALL DONE $(date '+%F %T') [$(pw)]" >> $M
