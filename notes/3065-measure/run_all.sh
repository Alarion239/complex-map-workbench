#!/bin/sh
# The #3065 measurement runs at this head, in order, through the kit's lavapipe launch (kit_run.js); logs and JSON beside this file.
cd "$(dirname "$0")/../.." || exit 1
D=notes/3065-measure
K="node $D/kit_run.js"
# Drops this sandbox's proxy notices (blocked hosts) from the logs.
F='agent-proxy|cdn.jsdelivr|If a host|Use the Read|redirector'
$K tools/first_visit_prof.js --rounds 12 --out $D/fv_default.json 2>&1 | grep -Ev "$F" > $D/fv_default.log
$K tools/first_visit_prof.js --rounds 6 --example 15 --scope all --out $D/fv_mk_all.json 2>&1 | grep -Ev "$F" > $D/fv_mk_all.log
$K tools/first_draw.js --rounds 6 --links --out $D/first_draw_default.json 2>&1 | grep -Ev "$F" > $D/first_draw_default.log
$K tools/probes/gl_trace.js --example -1 --runs 3 --isolate --warm --after 2000 --out $D/gl_trace_default.json 2>&1 | grep -Ev "$F" > $D/gl_trace_default.log
$K tools/probes/gl_trace.js --example 15 --scope all --runs 3 --isolate --warm --after 2000 --out $D/gl_trace_mk_all.json 2>&1 | grep -Ev "$F" > $D/gl_trace_mk_all.log
echo ALLDONE > $D/run_all.done
