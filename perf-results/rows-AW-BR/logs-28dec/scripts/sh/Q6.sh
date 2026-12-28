# Row 6 (8046719174), its commands in order. Added by the agent, marked "# agent": stop at the first failing step, so
# nothing is committed or pushed after a failed run (the failure rule: note it and skip); the tag-or-sha choice the row
# names; the server bound to loopback (the firewall is on); the server killed on exit (the row's `kill %1`).
set -e
L=<scratchpad>/q6/logs   # agent
git fetch origin --tags
if git rev-parse -q --verify 'refs/tags/v17.0-beta.32^{commit}' >/dev/null; then REF=v17.0-beta.32; else REF=d0a698458; fi   # agent
echo "# checkout: $REF ($(git rev-parse --short=9 "$REF^{commit}"))"   # agent
git worktree add ../wt-quality $REF
cd ../wt-quality
npm ci --ignore-scripts
python3 build.py
python3 -m http.server 8793 --bind 127.0.0.1 --directory dist > $L/q6-http.log 2>&1 &   # leave it running (agent: --bind 127.0.0.1)
SRV=$!; trap 'kill $SRV 2>/dev/null; echo "# server stopped"' EXIT   # agent: the row's kill %1
sleep 2; node -e "fetch('http://localhost:8793/test.html').then(r => console.log('# server check: HTTP ' + r.status), e => { console.log('# server check failed: ' + e.message); process.exit(2) })"   # agent
set +e
test/regress/quality/run.sh --update-baseline 2>&1 | tee $L/q6-runsh.txt; RC=${PIPESTATUS[0]}   # agent: tee
echo "# run.sh exit $RC"
[ "$RC" = 0 ] || exit "$RC"   # agent
set -e
git switch -c claude/quality-baseline-1882
git add test/regress/quality/baseline.json test/regress/quality/golden/*.png
git commit -m "Quality baseline on Metal at $REF (#1882)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git push -u origin claude/quality-baseline-1882
echo "# pushed: claude/quality-baseline-1882 $(git rev-parse HEAD)"   # agent
