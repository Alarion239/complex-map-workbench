#!/bin/bash
# usage: m3531_run.sh <tag> <mesa cache dir> : one fresh daemon (fresh Chrome profile), the #3531 command file, its JSON
S=/tmp/claude-0/-home-user-complex-map-workbench/d92703f0-ce44-59cb-ada0-d82da398d45e/scratchpad
source $S/env.sh
export MESA_SHADER_CACHE_DIR="$2"; mkdir -p "$2"
cd $S/wt/g3531 || exit 1
D=test/g3531_cdp; mkdir -p $D/q; rm -f $D/q/*
node -e "require('./ci/lib').serve(process.env.DIST || 'dist', 8793).then(() => console.log('serving'))" > $S/m3531_$1.srv.log 2>&1 &
SP=$!
sleep 2
node $D/cdpd.js > $S/m3531_$1.daemon.log 2>&1 &
DP=$!
for i in $(seq 1 600); do [ -f $D/q/READY ] && break; [ -f $D/q/FATAL ] && break; sleep 0.2; done
echo "daemon $DP ready: $(cat $D/q/READY 2>/dev/null) mesa cache files before: $(find "$2" -type f | wc -l)"
Q_TIMEOUT=1800 node $D/q.js $S/${CMD:-m3531_cmd.js} > $S/m3531_$1.json 2>&1; echo "q exit $?"
echo "mesa cache files after: $(find "$2" -type f | wc -l)"
kill $DP $SP; wait $DP $SP 2>/dev/null
