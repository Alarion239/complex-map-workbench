git fetch origin +refs/pull/3368/head:refs/remotes/pr/3368
git worktree add --detach ../g-as 0e5b281f13f52eb3b577d00029ebfc7ddcda5148
cd ../g-as && npm ci && python3 build.py
node ci/browser.js --no-build --only '^steps_land_(h|nrm)_frag_cmd' > as.txt 2>&1
mkdir -p as-out && cp .ci/browser/steps_land_h_frag_cmd.js.json .ci/browser/steps_land_nrm_frag_cmd.js.json as-out/ && cp -r .ci/browser/frames as-out/ 2>/dev/null
grep -E "drawn by|^== " as.txt
