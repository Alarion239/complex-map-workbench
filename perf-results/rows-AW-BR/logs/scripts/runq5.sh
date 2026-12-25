#!/bin/zsh
# #2787 Part 1's queued rows on the Mac (24 Dec). Batch 1: the rows that gate a wave or a landing (AW, BK; then BR, BQ with
# its added command, BF', BJ). A pause (at most 40 min) while their results are posted, so nothing is measured meanwhile. Batch 2:
# the reruns of AP and AQ, then the rest in the queue's order, with AU (1-3 h) moved before BA, which the queue runs last.
# Each row's commands are in sh/<row>.sh, its comment's bash blocks verbatim (BR, BQ, BO, BL, AR, AQ: the added lines are
# commented there). Each runs with the main checkout as its directory, as the rows' ../g-* paths assume.
S=/private/tmp/claude-502/s/713439757937/scratchpad/q5
D=~/Code/complex-map-workbench
M=$S/logs/master.log
SEQ=0
pw() { pmset -g batt | awk -F"'" '/drawing from/ {s=$2} /InternalBattery/ {match($0, /[0-9]+%; [a-z ]+/); b=substr($0, RSTART, RLENGTH)} END {print s ", " b}'; }
userchrome() { ps -Ao command | grep -c '^/Applications/Google Chrome.app/Contents/MacOS/Google Chrome$'; }
job() { pgrep -f 'Runner.Worker' >/dev/null && echo "runner JOB" || echo "runner idle"; }
idle() { ioreg -c IOHIDSystem | awk '/HIDIdleTime/ {print int($NF/1000000000); exit}'; }
lid() { ioreg -r -k AppleClamshellState -d 4 | awk -F'= ' '/AppleClamshellState/ {print $2; exit}'; }
FREE_S=900
free_now() { [ "$(idle)" -ge $FREE_S ] && [ "$(userchrome)" = 0 ] && pmset -g batt | grep -q "AC Power" && [ "$(lid)" = No ]; }
wait_free() { # name: wait until the laptop is free (the user asked: run only when the laptop is free)
  free_now && return
  echo "  PAUSE before $1 $(date +%T): laptop in use (idle $(idle) s, user chrome $(userchrome), $(pw), lid closed $(lid))" >> $M
  until free_now; do sleep 30; done
  echo "  FREE $(date +%T): idle $(idle) s, going on with $1" >> $M
}
foreign() { pgrep -fl 'tools/glide_perf.js|tools/glide_attrib.js|ci/browser.js|tools/first_visit|tools/drawsplit|cdpd.js|mac_row_|row_3' ; }
run() { # name script
  local name=$1 scr=$S/sh/$1.sh
  wait_free $name
  SEQ=$((SEQ+1)); local L=$S/logs/runs/$(printf %02d $SEQ)-$name.log
  for i in {1..90}; do f=$(foreign); [ -z "$f" ] && break; [ $i = 1 ] && echo "  WAIT $name: another measurement is running: $(echo $f | head -2 | tr '\n' ' ')" >> $M; sleep 10; done
  pmset -g batt | grep -q "AC Power" || echo "  WARN on battery before $name [$(pw)]" >> $M
  [ "$(userchrome)" != 0 ] && echo "  WARN user Chrome open before $name" >> $M
  local t0=$(date +%s)
  echo "START $(printf %02d $SEQ) $name $(date +%T) [$(pw); $(job); user chrome $(userchrome); free $(df -h /Users | awk 'NR==2 {print $4}')]" >> $M
  { echo "\$ cd $D"; sed 's/^/$ /' $scr; echo "# start $(date '+%F %T') [$(pw)]"; } > $L
  (cd $D && bash $scr) >> $L 2>&1; local rc=$?
  echo "# end $(date '+%F %T') rc $rc [$(pw)]" >> $L
  grep -E 'ERROR|Error|FAIL|rror:|not found|Unknown|unknown|timeout|Timeout|fatal' $L | grep -v '^\$' | head -5 | sed "s/^/  ERR $name: /" >> $M
  local mi=$(awk -v t0=$t0 '$1 >= t0 {for (i = 1; i <= NF; i++) if ($i == "idle") {v = $(i+1) + 0; if (m == "" || v < m) m = v}} END {print (m == "" ? -1 : m)}' $S/logs/watch.log)
  [ "$mi" -ge 0 ] && [ "$mi" -lt 120 ] && echo "  WARN user input during $name: idle fell to $mi s (the row may need a rerun)" >> $M
  echo "END $(printf %02d $SEQ) $name rc=$rc $(date +%T) [$(pw); $(job); user chrome $(userchrome)]" >> $M
}
( while true; do echo "$(date +%s) $(date +%T) idle $(idle) [$(pw)] lid $(ioreg -r -k AppleClamshellState -d 4 | awk -F'= ' '/AppleClamshellState/ {print $2}') $(job) userchrome $(userchrome)"; sleep 30; done ) >> $S/logs/watch.log 2>&1 &
WATCH=$!
echo "WAITING $(date '+%F %T') for the laptop to be free (no input for $FREE_S s, user Chrome closed, on AC, lid open)" >> $M
wait_free BEGIN
for i in {1..60}; do c=$(ps -Ao pcpu,comm | awk '/mds|mdworker/ {s+=$1} END {print int(s)}'); [ "$c" -lt 15 ] && break; sleep 10; done
echo "BEGIN $(date '+%F %T') spotlight cpu $c [$(pw)]" >> $M
echo "== batch 1: the rows that gate wave 32 or a landing" >> $M
for r in AW BK BR BQ BFp BJ; do run $r; done
echo "CHECKPOINT $(date +%T): waiting for $S/go" >> $M
for i in {1..240}; do [ -f $S/go ] && break; sleep 10; done
echo "RESUME $(date +%T)" >> $M
echo "== batch 2: the reruns of AP and AQ, then the queue" >> $M
for r in AP AQ AR AS AV AX AY AZ BB BC BD BE BH BG BI BL BM BN BO BP AU BA; do run $r; done
echo "== ALL DONE $(date '+%F %T') [$(pw)]" >> $M
kill $WATCH
