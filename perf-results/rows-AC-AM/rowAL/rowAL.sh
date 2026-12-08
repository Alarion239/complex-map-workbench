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
