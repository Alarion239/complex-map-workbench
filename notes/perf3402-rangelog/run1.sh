#!/bin/bash
S=<scratchpad>
source $S/env.sh
export MESA_SHADER_CACHE_DIR=$S/mesa_rl; rm -rf $MESA_SHADER_CACHE_DIR; mkdir -p $MESA_SHADER_CACHE_DIR
cd $S/rlread
F='^\[agent\|^- \|^If a\|^Use the'
DS_ROOT=$S/wt/rl timeout 1800 node ab4.js --dpr 1 --scenes pull --frames 3 --vars orig,floor,nocol,count,c1,c2,c3,c4,orig --out $S/rlread/rl_d1_p0.5.json 2>&1 | grep --line-buffered -v "$F"
echo DONE
