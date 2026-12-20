#!/bin/bash
S=<scratchpad>
source $S/env.sh
export MESA_SHADER_CACHE_DIR=$S/mesa_rl; rm -rf $MESA_SHADER_CACHE_DIR; mkdir -p $MESA_SHADER_CACHE_DIR
cd $S/rlread
F='^\[agent\|^- \|^If a\|^Use the'
for sc in poly rat land cbexpin sqexpin cbsinin; do
  DS_ROOT=$S/wt/rl timeout 1500 node ab4.js --dpr 1 --park 0.5 --scenes $sc --frames 5 --vars c6,c7,ctl,exact,ctl,exact,pxctl,pxexact --out $S/rlread/rl5_$sc.json 2>&1 | grep --line-buffered -v "$F"
done
echo DONE
