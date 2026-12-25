git fetch origin claude/stack3d-3585-copies-mask
git worktree add --detach ../g-bfp 4dfd68376fba40b2f8e73d0f258ff3330f41334d
cd ../g-bfp && npm ci
node ci/browser.js --only '^steps_sphere_copies_mask_cmd\.js$' > rowBFp_A.txt 2>&1; echo "A exit $?" >> rowBFp_A.txt
cp .ci/browser/steps_sphere_copies_mask_cmd.js*.json .
node ci/browser.js --include-excluded --only '^steps_sphere_carried_mac_cmd\.js$' > rowBFp_B.txt 2>&1; echo "B exit $?" >> rowBFp_B.txt
cp .ci/browser/steps_sphere_carried_mac_cmd.js.json rowBFp_B.json
