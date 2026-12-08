#!/bin/bash
# #2787 Part 1 queued rows, run order of comment 7444442279 (+ AJ after AI, AL and AM last).
# Commands are the issue's, verbatim; each row runs in its own worktree under ~/Desktop.
set +e
D=/Users/alarion239/Desktop
L=$D/mac-perf-2026-12-07/logs
mkdir -p $L
cd $D/complex-map-workbench

stamp() { echo "[$(date '+%Y-%m-%d %H:%M:%S %Z')] $*" | tee -a $L/status.log; }
row() { # row NAME FUNC
  stamp "START $1"; local t0=$(date +%s)
  ( set -x; $2 ) > $L/row$1.log 2>&1; local rc=$?
  stamp "END   $1 rc=$rc $(( ($(date +%s) - t0) / 60 )) min"
}

rowAI() {
  cd $D/complex-map-workbench
  for r in 1 2 3; do for w in g-aib g-aip; do for z in 1 0.25 4; do for d in 2 1; do
    setup="(() => { const v = __cmwFigureState().srcView; __cmwSet('srcView', { cx: v.cx, cy: v.cy, s: v.s * $z }); __cmwSteps({ ahead: { cost: 1 } }); return 1; })()"
    (cd ../$w && node tools/glide_perf.js --dist dist --dpr $d --scenes pull --reps 3 --setup "$setup" --label "$w-x$z-d$d-r$r" --out "../rowAI.$w.r$r.x$z.d$d.json")
  done; done; done; done
  for w in g-aib g-aip; do
    (cd ../$w && node tools/glide_attrib.js --dist dist --dpr 2 --scenes pull --setup "__cmwSteps({ ahead: { cost: 1 } })" --out ../rowAI.$w.attrib.json)
  done
}

rowAJ() {
  cd $D/complex-map-workbench
  git worktree add --detach ../g-aj bc132afc9eb998c0ce94720aefa3169cb37d6d49
  cd ../g-aj && npm ci && python3 build.py
  S='__cmwSteps({ T: __cmwSteps().planes.length - 1 })'
  caffeinate -d -i sh -c "for z in 1 4; do node tools/glide_perf.js --dist dist --dpr 2 --sync 0 --scenes se\$z,ex\$z,qe\$z --reps 3 --setup '$S' --until '__cmwSteps().ready.ready' --prof --label rowAJ-x\$z --out rowAJ.x\$z.json; done"
  node tools/glide_attrib.js --dist dist --dpr 2 --scenes se1,se4,qe1 --setup "$S" --out rowAJ.attrib.json
}

rowAH() {
  cd $D/complex-map-workbench
  for r in 1 2 3; do for w in g-ahb g-ahp; do
    (cd ../$w && node tools/first_visit_press.js --rounds 1 --press-at 3000 --press play --clear-metal-cache --out ../rowAH.$w.r$r.json > ../rowAH.$w.r$r.txt)
  done; done
}

rowAG() {
  cd $D/g-ag
  node tools/first_draw.js --rounds 3 --links --clear-metal-cache --out rowAG.json > rowAG.txt
}

rowAF() {
  for w in g-afb g-afp; do for d in 2 1; do
    (cd $D/$w && CMW_DPR=$d node ci/browser.js --only '^zz_3124_settle_cmd\.js$'; cp .ci/browser/zz_3124_settle_cmd.js.json rowAF.d$d.json)
  done; done
}

rowAC() {
  cd $D/g-nf
  for d in 2 1; do for s in 52 13; do for r in 1 2 3; do for m in tf frag; do
    F=false; [ $m = tf ] && F=true
    node tools/glide_perf.js --dist dist --dpr $d --scenes land --reps 3 \
      --setup "(__cmwSet('srcView', { cx: 0, cy: 0, s: $s }), GLR._lw = { nrmTF: $F }, __cmwSteps({ ahead: { cost: 1 } }), 1)" \
      --label "nf-$m-s$s-d$d-r$r" --out "rowNF.$m.s$s.d$d.r$r.json"
  done; done; done; done
}

rowAD() {
  cd $D/g-hf
  for d in 2 1; do for s in 52 13; do for r in 1 2 3; do for m in tf frag; do
    F=false; [ $m = tf ] && F=true
    node tools/glide_perf.js --dist dist --dpr $d --scenes land --reps 3 \
      --setup "(__cmwSet('srcView', { cx: 0, cy: 0, s: $s }), GLR._lw = { hTF: $F }, __cmwSteps({ ahead: { cost: 1 } }), 1)" \
      --label "hf-$m-s$s-d$d-r$r" --out "rowHF.$m.s$s.d$d.r$r.json"
  done; done; done; done
  node ci/browser.js --only '^steps_land_(h|nrm)_frag_cmd' > rowHF.exact.txt
}

rowAE() {
  cd $D/g-ix
  for d in 2 1; do for m in arrays idx; do
    I=false; [ $m = idx ] && I=true
    node tools/glide_attrib.js --dist dist --scenes land --surf land --dpr $d --draws --vs-only \
      --setup "(GLR._lw = { idx: $I }, 1)" --out "rowAE.$m.d$d.json"
  done; done
}

rowAL() {
  cd $D/complex-map-workbench
  git worktree add --detach ../g-al 918e42146
  cd ../g-al && npm ci && python3 build.py
  cat > rowAL.sh <<'SH'
UREV='__cmwSteps().ready.ready && (() => { const k = __cmwGlideRev(); return !!k.cur && !k.busy && !k.warm && k.jobs.warm; })()'
for d in 2 1; do for k in 0.25 1 4; do sv=$(python3 -c "print(90*$k)")
  for m in shipped full mesh; do
    case $m in
      shipped) set="__cmwSteps({ ahead: { cost: 1 } })"; u="$UREV";;
      full) set="__cmwSteps({ ahead: { cost: 1 }, half: false })"; u="$UREV";;
      mesh) set="__cmwSteps({ ahead: { cost: 1 }, half: false }), __cmwForceForward(['__svGlide'])"; u='__cmwSteps().ready.ready';;
    esac
    node tools/glide_perf.js --dist dist --scenes gammad --dpr $d --reps 3 --setup "$set, __cmwSet('srcView', { cx: -0.5, cy: 0, s: $sv })" --until "$u" --read "__cmwGlideRev().cur" --label gammad-$m-x$k-d$d --out rowAL.gammad-$m-x$k-d$d.json
done; done; done
SH
  caffeinate -d -i sh rowAL.sh
}

rowAM() {
  cd $D/complex-map-workbench
  git worktree add ../wt2766 72dac9e61 && cd ../wt2766 && npm ci && python3 build.py
  for v in "base|globalThis.__lpOff=true;globalThis.__lpIdx=false" "idx|globalThis.__lpOff=true;globalThis.__lpIdx=true" "prep|globalThis.__lpIdx=false" "prepidx|globalThis.__lpIdx=true"; do n=${v%%|*}; e=${v#*|}
    node tools/glide_perf.js --scenes def,defin,poly,rat --dpr 2 --reps 3 --setup "$e" --label $n --out mac_perf_$n.json
    node tools/glide_attrib.js --scenes def,defin,poly,rat --dpr 2 --draws --vs-only --setup "$e" --out mac_attrib_$n.json
  done
}

# quiet-machine watch: power source, CI runner jobs, other Chrome
( while true; do
    echo "$(date '+%H:%M:%S') $(pmset -g batt | sed -n 1p | tr -d "'") worker=$(pgrep -f Runner.Worker >/dev/null && echo BUSY || echo idle) lpm=$(pmset -g | awk '/lowpowermode/{print $2}')" >> $L/watch.log
    sleep 30
  done ) & WATCH=$!

stamp "BEGIN $(sw_vers -productVersion) $(sysctl -n machdep.cpu.brand_string)"
for r in ${ROWS:-AI AJ AH AG AF AC AD AE AL AM}; do row $r row$r; done
kill $WATCH
stamp "ALL DONE"
