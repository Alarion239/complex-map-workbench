#!/bin/sh
# usage: runw.sh LOGTAG then env ZZ_*; runs the zz3677w harness in wt3677r and copies its json
cd /home/user/wt3677r
unset CHROMIUM_WEBGL_RENDERER CHROMIUM_WEBGL_RENDERER_FIRST VK_DRIVER_FILES
export CMW_ANGLE=vulkan GALLIUM_OVERRIDE_CPU_CAPS=avx VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json CMW_CHROME_ARGS="--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface"
export ZZ_PNGDIR=/tmp/claude-0/s/387518858872/png3677
timeout 3000 node ci/browser.js --only zz3677w --include-excluded ${ZZ_NOBUILD:+--no-build} > /tmp/claude-0/s/387518858872/w_$1.log 2>&1
echo "done $?" >> /tmp/claude-0/s/387518858872/w_$1.log
cp .ci/browser/zz3677w_cmd.js.json /tmp/claude-0/s/387518858872/w_$1.json
