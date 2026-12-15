#!/bin/bash
# pair.sh SCOPE SCENE N [FIRST]: N cold pairs of arrival_pair_cmd.js, base /tmp/claude-0/b3627 (B) and fix /tmp/claude-0/w3627
# (F), the order alternating (odd pairs B first); each run a fresh Mesa cache and Chrome profile -> pairs/SCOPE_SCENE_i_ARM.json
S=$1; SC=$2; N=$3; FIRST=${4:-1}
unset CHROMIUM_WEBGL_RENDERER CHROMIUM_WEBGL_RENDERER_FIRST VK_DRIVER_FILES CMW_TRACE_FILE
export GALLIUM_OVERRIDE_CPU_CAPS=avx CMW_ANGLE=vulkan VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json CMW_VENDOR=1 CMW_CHROME_ARGS='--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface' CHROME_BIN=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome
export CMW_TRACE_SCOPE=$S CMW_PAIR_SCENE=$SC
one() { # arm dir i
  cd "$2"; export MESA_SHADER_CACHE_DIR=$(mktemp -d /tmp/claude-0/arr/3627/mesa-XXXX)
  timeout 600 node ci/browser.js --no-build --port 8841 --only '^arrival_pair_cmd\.js' > /tmp/claude-0/arr/3627/pairs/last.log 2>&1
  cp .ci/browser/arrival_pair_cmd.js.json /tmp/claude-0/arr/3627/pairs/${S}_${SC}_$3_$1.json; rm -rf "$MESA_SHADER_CACHE_DIR"
  grep -q "drawn by: ANGLE (Mesa, Vulkan 1.4.318" /tmp/claude-0/arr/3627/pairs/last.log || echo "WRONG RENDERER $S $SC $3 $1"
  echo "$S $SC $3 $1 done $(date -u +%T)"
}
for i in $(seq $FIRST $N); do
  if [ $((i % 2)) -eq 1 ]; then one B /tmp/claude-0/b3627 $i; one F /tmp/claude-0/w3627 $i; else one F /tmp/claude-0/w3627 $i; one B /tmp/claude-0/b3627 $i; fi
done
