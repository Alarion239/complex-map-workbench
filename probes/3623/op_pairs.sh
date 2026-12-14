for k in 1 2; do for x in "fix 8822" "red 8824"; do set -- $x; MESA_SHADER_CACHE_DIR=$(mktemp -d /tmp/claude-0/bis/mesa.XXXX) /tmp/claude-0/bis/runhw.sh cold_$1_$k $2 2>&1 | head -6 >> $L; done; done
cd /tmp/claude-0/arr/3424
for k in $(seq 1 12); do
  if [ $((k % 2)) = 1 ]; then ORD="base:8823 fix:8822"; else ORD="fix:8822 base:8823"; fi
  for x in $ORD; do t=${x%%:*}; p=${x##*:}
    MESA_SHADER_CACHE_DIR=$(mktemp -d /tmp/claude-0/bis/mesa.XXXX) timeout 300 ./suite.sh $p /tmp/claude-0/bis/settle_why_cmd.js /tmp/claude-0/bis/op_${t}_$k.json > /dev/null 2>&1
    python3 -c "
import json;r=json.load(open('/tmp/claude-0/bis/op_${t}_$k.json')); run=r['info']['runs'][0]; ch=run['ch']
ev=lambda k,v:[c[0] for c in ch if c[1]==k and c[2]==v]
a=ev('anim',True); s1=ev('stage',1)
lg=max([l[1] for l in run['long'] if a and l[0]>=a[0] and (not s1 or l[0]<s1[0])] or [0])
print('OP $t $k ready',(ev('ready',True) or [None])[0],'stage1',(s1 or [None])[0],'done',run.get('done'),'glideLong',lg,'halfWarms',len([w for w in run['warm'] if w[0]=='warmInverse' and w[3]=='true']))" >> $L 2>&1
  done
