#!/bin/bash
# suite.sh TAG SUITE_REGEX [DIR]: one cold run of a suite (fresh Mesa cache) in DIR (default /tmp/claude-0/w3627)
cd "${3:-/tmp/claude-0/w3627}"
unset CHROMIUM_WEBGL_RENDERER CHROMIUM_WEBGL_RENDERER_FIRST VK_DRIVER_FILES CMW_TRACE_FILE
export GALLIUM_OVERRIDE_CPU_CAPS=avx CMW_ANGLE=vulkan VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json CMW_VENDOR=1 CMW_CHROME_ARGS='--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface' CHROME_BIN=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome
export MESA_SHADER_CACHE_DIR=$(mktemp -d /tmp/claude-0/arr/3627/mesa-XXXX)
timeout 1500 node ci/browser.js --no-build --port 8841 --only "$2" > /tmp/claude-0/arr/3627/$1.log 2>&1; echo "exit $?"
f=$(ls -t .ci/browser/*.json | head -1); cp "$f" /tmp/claude-0/arr/3627/$1.json
rm -rf "$MESA_SHADER_CACHE_DIR"
grep -E "drawn by|^== |^  FAIL" /tmp/claude-0/arr/3627/$1.log | cut -c1-600
