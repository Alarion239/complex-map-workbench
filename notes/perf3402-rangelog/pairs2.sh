#!/bin/bash
S=<scratchpad>
source $S/env.sh
export MESA_SHADER_CACHE_DIR=$S/mesa_pairs; rm -rf $MESA_SHADER_CACHE_DIR; mkdir -p $MESA_SHADER_CACHE_DIR
cd $S/rlread
F='^\[agent\|^- \|^If a\|^Use the'
DS_ROOT=$S/wt/em timeout 2400 node ab5.js --dpr 1 --park 0.5 --scenes pull --frames 5 --pairs 7 --src-out $S/rlread/base_from_head2.glsl --out $S/rlread/pairs2_d1.json 2>&1 | grep --line-buffered -v "$F"
cmp $S/rlread/base_from_head2.glsl $S/rlread/pull_p0_fs.glsl && echo BASE-EQUALS-INTEGRATION
DS_ROOT=$S/wt/em timeout 2400 node ab5.js --dpr 2 --park 0.5 --scenes pull --frames 5 --pairs 5 --out $S/rlread/pairs2_d2.json 2>&1 | grep --line-buffered -v "$F"
echo DONE
