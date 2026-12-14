#!/bin/bash
# suite.sh PORT CMDFILE OUT
K=/home/user/complex-map-workbench/test/arrival_cdp
cd /home/user/complex-map-workbench
touch $K/q/QUIT; for i in $(seq 1 20); do pgrep -f "arrival_cdp/cdpd.js" >/dev/null || break; sleep 1; done
rm -f $K/q/*.js $K/q/*.out $K/q/READY $K/q/QUIT
unset CHROMIUM_WEBGL_RENDERER CHROMIUM_WEBGL_RENDERER_FIRST VK_DRIVER_FILES
export CMW_PORT=$1 CHROME_BIN=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome GALLIUM_OVERRIDE_CPU_CAPS=avx CMW_ANGLE=vulkan VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json CMW_VENDOR=1 CMW_CHROME_ARGS='--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface'
(nohup node $K/cdpd.js > /tmp/claude-0/arr/3424/cdpd.log 2>&1 &); for i in $(seq 1 30); do [ -f $K/q/READY ] && break; sleep 1; done
Q_TIMEOUT=1700 node $K/q.js $2 > $3
