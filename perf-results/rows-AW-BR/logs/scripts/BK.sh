git fetch origin claude/rest-front-3497
git worktree add --detach ../g-bk d4445f44ef0e119d6998ac93b7c849af1773a017
cd ../g-bk && npm ci
node ci/browser.js --only '^steps_rest_front_cmd\.js$' > rowBK.txt 2>&1; echo "suite exit $?" >> rowBK.txt
cp .ci/browser/steps_rest_front_cmd.js.json rowBK_info.json
