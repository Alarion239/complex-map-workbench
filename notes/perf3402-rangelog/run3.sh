#!/bin/bash
S=<scratchpad>
source $S/env.sh
export MESA_SHADER_CACHE_DIR=$S/mesa_rl; rm -rf $MESA_SHADER_CACHE_DIR; mkdir -p $MESA_SHADER_CACHE_DIR
cd $S/rlread
F='^\[agent\|^- \|^If a\|^Use the'
for p in 0.15 0.5 0.85; do DS_ROOT=$S/wt/rl timeout 1800 node ab4.js --dpr 1 --park $p --scenes pull --frames 5 --vars c5,ctl,exact,tight,ctl,exact,tight,ctl,exact,pxctl,pxexact,pxtight --out $S/rlread/rl3_p$p.json 2>&1 | grep --line-buffered -v "$F"; done
DS_ROOT=$S/wt/rl timeout 1800 node ab4.js --dpr 2 --scenes pull --frames 5 --vars ctl,exact,ctl,exact,ctl,exact,pxctl,pxexact --out $S/rlread/rl3_d2.json 2>&1 | grep --line-buffered -v "$F"
echo DONE
