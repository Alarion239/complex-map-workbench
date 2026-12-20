#!/bin/bash
S=<scratchpad>
source $S/env.sh
export MESA_SHADER_CACHE_DIR=$S/mesa_rl; rm -rf $MESA_SHADER_CACHE_DIR; mkdir -p $MESA_SHADER_CACHE_DIR
cd $S/rlread
F='^\[agent\|^- \|^If a\|^Use the'
DS_ROOT=$S/wt/rl timeout 1800 node ab4.js --dpr 1 --scenes pull --frames 5 --vars ctl,tight,ctl,tight,ctl,tight,pxctl,pxtight --out $S/rlread/rl2_d1.json 2>&1 | grep --line-buffered -v "$F"
DS_ROOT=$S/wt/rl timeout 1800 node ab4.js --dpr 2 --scenes pull --frames 5 --vars ctl,tight,ctl,tight,pxctl,pxtight --out $S/rlread/rl2_d2.json 2>&1 | grep --line-buffered -v "$F"
for p in 0.15 0.85; do DS_ROOT=$S/wt/rl timeout 1800 node ab4.js --dpr 1 --park $p --scenes pull --frames 3 --vars c1,c2,c3,c4,ctl,tight,ctl,tight,pxctl,pxtight --out $S/rlread/rl2_p$p.json 2>&1 | grep --line-buffered -v "$F"; done
echo DONE
