#!/bin/bash
# run.sh TAG [SCOPE] [SYNC]: one cold run of the draws probe in /tmp/claude-0/w3627 (fresh Mesa cache, fresh Chrome profile)
cd /tmp/claude-0/w3627
unset CHROMIUM_WEBGL_RENDERER CHROMIUM_WEBGL_RENDERER_FIRST VK_DRIVER_FILES CMW_TRACE_FILE
export GALLIUM_OVERRIDE_CPU_CAPS=avx CMW_ANGLE=vulkan VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json CMW_VENDOR=1 CMW_CHROME_ARGS='--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface' CHROME_BIN=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome
export CMW_TRACE_SCOPE="$2" CMW_SYNC="$3"
export MESA_SHADER_CACHE_DIR=$(mktemp -d /tmp/claude-0/arr/3627/mesa-XXXX)
timeout 900 node ci/browser.js --no-build --port 8841 --only '^arrival_draws_cmd\.js' > /tmp/claude-0/arr/3627/$1.log 2>&1
cp .ci/browser/arrival_draws_cmd.js.json /tmp/claude-0/arr/3627/$1.json
rm -rf "$MESA_SHADER_CACHE_DIR"
node -e "const i=require('/tmp/claude-0/arr/3627/$1.json').out.info,g=i.g,A=Math.round(g.arrive);console.log('$1 scope',g.scope,'set',i.scopeSet,'| anim',Math.round(g.anim)-A,'lastMove',Math.round(g.lastMove)-A,'ticks',g.ticks.length,'| long>=300 from anim:',JSON.stringify(g.long.filter(l=>l.start>=g.anim-5&&l.ms>=300).map(l=>[l.start-A,l.ms])));for(const d of (i.draws||[]))console.log('  ',d.at-A,d.ms,d.k,d.prog.slice(0,60),'fbo',d.fbo,'blend',d.blend,'cm',d.cm.map(Number).join(''),'sc',d.sc,'|',d.stack.split(' < ').slice(0,6).map(x=>x.replace(/^at /,'').split(' (')[0]).join(' < '))"
