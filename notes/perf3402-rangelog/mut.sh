#!/bin/bash
S=<scratchpad>
source $S/env.sh
cd $S/wt/em
F=src/gl/02-glsl-inverse.js
summ() {
  python3 - "$1" <<'PY'
import json,sys
for lab in ('dpr1','dpr2'):
    try: o=json.load(open(f'.ci/browser/steps_exact_margins_cmd.js_{lab}_.json')); o=o.get('out',o)
    except Exception as e: print(sys.argv[1],lab,'NO JSON',e); continue
    same=[]; rej=[]
    for k,v in o['info'].items():
        if isinstance(v,dict) and 'same' in v:
            bad=[(r['apart'],r['max'],r['defs']) for r in v['same'].get('recs',[]) if r['max']]
            if bad or v['same'].get('err'): same.append((k,bad[:3],v['same'].get('err')))
            if 'rej' in v: rej.append((k,[(round(r['head'],4),round(r['base'],4)) for r in v['rej']['recs']]))
    print(sys.argv[1],lab,'pass' if o['pass'] else 'FAIL',len(o['fails']),'fails'); print('  same-diffs',same); print('  rej',rej)
    print('  failnames',[f['name'][:110] for f in o['fails']][:12])
PY
}
run() { timeout 1500 node ci/browser.js --no-build --only '^steps_exact_margins_cmd' > $S/rlread/mut_$1.log 2>&1; summ $1; }
build() { python3 build.py > /dev/null 2>&1 || echo BUILD FAIL; }
cp $F $S/rlread/02.head.js
run head2
# M1 tight: the window's ends alone
python3 - <<'PY'
p='src/gl/02-glsl-inverse.js'; s=open(p).read(); a='lo = ceil(min(xa, xb) - dl); hi = floor(max(xa, xb) + dl);'
assert s.count(a)==1; open(p,'w').write(s.replace(a,'lo = ceil(min(xa, xb)); hi = floor(max(xa, xb));'))
PY
build; run tight; cp $S/rlread/02.head.js $F
# M2 keeps ±1
python3 - <<'PY'
p='src/gl/02-glsl-inverse.js'; s=open(p).read(); a='    if (!(dl < 1.0)) dl = 1.0;'
assert s.count(a)==1; open(p,'w').write(s.replace(a,'    dl = 1.0;'))
PY
build; run keep1; cp $S/rlread/02.head.js $F
# M3 delta/4
python3 - <<'PY'
p='src/gl/02-glsl-inverse.js'; s=open(p).read(); a='dl = 1.01 * IX_RAMP * ixFoot'
assert s.count(a)==1; open(p,'w').write(s.replace(a,'dl = 0.25 * 1.01 * IX_RAMP * ixFoot'))
PY
build; run quarter; cp $S/rlread/02.head.js $F
build; git diff --stat
echo DONE
