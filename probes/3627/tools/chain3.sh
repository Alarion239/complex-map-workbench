#!/bin/bash
# the deadlock mutant on the #3627 head, then steps_glide_warm with the suites before it in the exact shard, 2x per arm
O=/tmp/claude-0/arr/3627/chain3; mkdir -p $O; T=/tmp/claude-0/arr/3627/tools
cd /tmp/claude-0/w3627; echo "== head $(git rev-parse --short HEAD) $(date -u +%T)"
python3 - <<'PY'
p='/tmp/claude-0/w3627/src/app/19-steps-view.js'; s=open(p).read()
o="    const rest = total > 0 && done === total;"; assert s.count(o)==1
s=s.replace(o,"    const rest = total > 0 && done === total && !svInvJobs.some((j) => svInvTier(j) <= 2);"); open(p,'w').write(s)
PY
python3 build.py > $O/build_mut.log 2>&1; $T/suite.sh mut_deadlock4 '^steps_arrive_pipes_cmd\.js' > $O/mut.out 2>&1
git checkout -- src/app/19-steps-view.js; python3 build.py > $O/build.log 2>&1
echo "deadlock mutant: $(head -1 $O/mut.out) $(grep -E 'ready \(the gauge' $O/mut.out | cut -c1-200)"; git status --short
unset CHROMIUM_WEBGL_RENDERER CHROMIUM_WEBGL_RENDERER_FIRST VK_DRIVER_FILES
export GALLIUM_OVERRIDE_CPU_CAPS=avx CMW_ANGLE=vulkan VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json CMW_VENDOR=1 CMW_CHROME_ARGS='--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface'
RE='^(steps_glide_look|p5_accept|link_standin|svready|steps_glide_negpow|svplay_gate|svplay_gate_mask|steps_gate_failed|steps_glide_closed|steps_glide_warm)_cmd\.js'
for k in 1 2; do for arm in F B; do d=/tmp/claude-0/w3627; [ $arm = B ] && d=/tmp/claude-0/b3627; cd $d
  export MESA_SHADER_CACHE_DIR=$(mktemp -d /tmp/claude-0/arr/3627/mesa-XXXX)
  timeout 3000 node ci/browser.js --no-build --port 8844 --shard exact --only "$RE" > $O/gw_${arm}$k.log 2>&1
  rm -rf "$MESA_SHADER_CACHE_DIR"
  echo "glide_warm in shard $arm$k: $(grep -E '^### Browser' $O/gw_${arm}$k.log) | $(grep -E '== (pass|FAIL) steps_glide_warm' $O/gw_${arm}$k.log)"; grep -E "^== FAIL|^  FAIL" $O/gw_${arm}$k.log | cut -c1-220
done; done
