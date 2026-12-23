#!/bin/bash
# Rebuilds train 32ac's trial in the checkout given as $1: the PRs in $PRS32AC merged in that order on integration eef8d8ce0
# (the head train 32aa landed). Conflicts are allowed only in the suite lists; the embedded resolver merges those lists shard by shard
# (each shard: ours, plus theirs' additions over the base, minus theirs' removals) and git merge-file does the rest.
# Usage: PRS32AC="n:sha ..." WANT=<sha> bash trial32ac.sh <git checkout dir>   (the checkout must have no local changes)
set -euo pipefail
TIS_RESOLVER="$(cd "$(dirname "$0")" && pwd)/tis_resolve.py"; REPIN="$(cd "$(dirname "$0")" && pwd)/tis_repin.py"
cd "$1"
BASE=eef8d8ce064d6e16a90740bd858d4af888c93d86
WANT="${WANT:-}"
PRS32AC="${PRS32AC:?set PRS32AC}"
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "the checkout has local changes"; exit 5; }
git cat-file -e "$BASE^{commit}" 2>/dev/null || timeout 180 git fetch -q origin claude/funny-darwin-l5uis3
git cat-file -e "$BASE^{commit}"
for p in $PRS32AC; do n=${p%%:*}; git cat-file -e "${p#*:}^{commit}" 2>/dev/null || timeout 180 git fetch -q origin "+refs/pull/$n/head:refs/remotes/pr/$n"; git cat-file -e "${p#*:}^{commit}"; done
git checkout -q --detach "$BASE"
export GIT_AUTHOR_NAME=Claude GIT_AUTHOR_EMAIL=noreply@anthropic.com GIT_COMMITTER_NAME=Claude GIT_COMMITTER_EMAIL=noreply@anthropic.com
export GIT_AUTHOR_DATE='2026-12-16T00:00:00Z' GIT_COMMITTER_DATE='2026-12-16T00:00:00Z'
resolve_shards() {
python3 - <<'PYEOF'
import re, subprocess, sys, tempfile, os
F = 'ci/browser_shards.js'
def stage(n): return subprocess.run(['git', 'show', f':{n}:{F}'], capture_output=True, text=True, check=True).stdout
B, O, T = stage(1), stage(2), stage(3)
RX = re.compile(r"^(\s*\{ id: '([^']+)', suites: \[)(.*?)(\] \},)(.*)$")
def shards(txt):
    d = {}
    for l in txt.split('\n'):
        m = RX.match(l)
        if m: d[m.group(2)] = (re.findall(r"'([^']+)'", m.group(3)), m.group(5))
    return d
sb, so, st = shards(B), shards(O), shards(T)
merged = {}
for sid in set(so) | set(st):
    b = sb.get(sid, ([], None)); o = so.get(sid); t = st.get(sid)
    if o is None or t is None: continue
    lst = [s for s in o[0] if not (s in b[0] and s not in t[0])]
    lst += [s for s in t[0] if s not in b[0] and s not in lst]
    bc = (b[1] or '').rstrip(); oc = o[1].rstrip(); tc = t[1].rstrip()
    if tc == bc or tc == oc: com = o[1]
    elif oc == bc: com = t[1]
    elif bc and oc.startswith(bc) and tc.startswith(bc): com = oc + tc[len(bc):]; print(f'  {sid}: both comments extended; kept both additions')
    else:
        # 3-way on the '; '-separated notes: theirs' removals leave ours, a note theirs rewrote (same stem before the
        # last ' (') replaces ours in place, and theirs' new notes go at the end
        bs, os_, ts = bc.split('; '), oc.split('; '), tc.split('; ')
        rem = [x for x in bs if x not in ts]
        add = [x for x in ts if x not in bs and x not in os_]
        res = list(os_)
        for a in add:
            stem = next((r for r in rem if r in res and a.startswith(r.rsplit(' (', 1)[0])), None)
            if stem: res[res.index(stem)] = a; rem.remove(stem)
            else: res.append(a)
        res = [x for x in res if x not in rem]
        com = '; '.join(res) + o[1][len(oc):]
        print(f'  {sid}: both comments changed; ours with {len(add)} note(s) of theirs, {len(rem)} removed')
    merged[sid] = (lst, com)
def sub(txt):
    res = []
    for l in txt.split('\n'):
        m = RX.match(l)
        if m and m.group(2) in merged:
            lst, com = merged[m.group(2)]
            l = m.group(1) + ', '.join(f"'{s}'" for s in lst) + m.group(4) + com
        res.append(l)
    return '\n'.join(res)
d = tempfile.mkdtemp()
for nm, txt in (('o', O), ('b', B), ('t', T)): open(os.path.join(d, nm), 'w').write(sub(txt))
r = subprocess.run(['git', 'merge-file', '-p', os.path.join(d, 'o'), os.path.join(d, 'b'), os.path.join(d, 't')], capture_output=True, text=True)
if r.returncode != 0: print(f'{F}: non-shard conflict remains ({r.returncode}): refused'); sys.exit(1)
open(F, 'w').write(r.stdout)
print(f'{F}: resolved ({len(merged)} shards 3-way)')
PYEOF
}
resolve_views() {
# ci/suite_views.js: only conflicts where both sides added entries to an unchanged base (an empty diff3 base part) are
# resolved, by keeping both sides' lines (ours first); any other conflict is refused.
git checkout -q --conflict=diff3 ci/suite_views.js
python3 - <<'PYEOF'
import sys
F = 'ci/suite_views.js'
out, st, ours, base, theirs, n = [], 0, [], [], [], 0
for l in open(F).read().split('\n'):
    if st == 0 and l.startswith('<<<<<<< '): st, ours, base, theirs = 1, [], [], []; continue
    if st == 1 and l.startswith('||||||| '): st = 2; continue
    if st in (1, 2) and l == '=======': st = 3; continue
    if st == 3 and l.startswith('>>>>>>> '):
        if base: print(f'{F}: a conflict changes base lines: refused'); sys.exit(1)
        out += ours + [t for t in theirs if t not in ours]; st = 0; n += 1; continue
    (out, ours, base, theirs)[st].append(l)
if st: print(f'{F}: unterminated conflict'); sys.exit(1)
open(F, 'w').write('\n'.join(out)); print(f'{F}: resolved ({n} both-added conflicts)')
PYEOF
}
for p in $PRS32AC; do n=${p%%:*}; sha=${p#*:}
  if git merge -q --no-ff --no-edit -m "trial 32ac: merge #$n ($sha)" "$sha" >/dev/null 2>&1; then :
  else
    u="$(git diff --name-only --diff-filter=U | tr '\n' ' ')"
    for f in $u; do case "$n:$f" in *:ci/browser_shards.js|*:ci/suite_views.js|*:ci/browser_suites.js|*:test/t_inverse_size.js|*:ci/impact.js|*:src/app/21-test-hooks.js|3927:test/steps_press_points_cmd.js|3928:tools/glide_perf.js|3963:src/app/19-steps-warm.js) ;; *) echo "#$n: conflict outside the suite lists: $f"; git merge --abort; exit 6;; esac; done
    # ci/browser_suites.js: both sides added a suite's entry at the same place; keep both (ours, then theirs), base hunks empty only
    case " $u " in *" ci/browser_suites.js "*) d=$(mktemp -d); git show :1:ci/browser_suites.js > $d/b; git show :2:ci/browser_suites.js > $d/o; git show :3:ci/browser_suites.js > $d/t
      { git merge-file -p --diff3 $d/o $d/b $d/t || true; } | awk '/^\|\|\|\|\|\|\|/{f=1;next} /^=======/{if(f){f=0}} f{bad=1} END{exit bad}' || { echo "#$n: browser_suites.js conflict has base lines"; git merge --abort; exit 6; }
      git merge-file --union $d/o $d/b $d/t || true; cp $d/o ci/browser_suites.js; rm -rf $d; git add ci/browser_suites.js; echo "  ci/browser_suites.js: both-added entries kept";; esac
    case " $u " in *" ci/suite_views.js "*) resolve_views || { git merge --abort; exit 6; }; git add ci/suite_views.js;; esac
    case " $u " in *" test/t_inverse_size.js "*) python3 "$TIS_RESOLVER" || { git merge --abort; exit 6; }; git add test/t_inverse_size.js;; esac
    case " $u " in *" ci/impact.js "*) python3 "$(dirname "$TIS_RESOLVER")/impact_resolve.py" || { git merge --abort; exit 6; }; git add ci/impact.js;; esac
    # #3927 has two merge bases (its fork point a35746fcc, which #3963 also carries, and eef8d8ce0), so its hook line is merged against a35746fcc (rvD 7922528443: both sides once)
    case "$n: $u " in "3927:"*" src/app/21-test-hooks.js "*) python3 "$(dirname "$TIS_RESOLVER")/hooks_clause3.py" a35746fcc7d09e1dbc483aea4891fc186cfc508a || { git merge --abort; exit 6; }; git add src/app/21-test-hooks.js;;
      *" src/app/21-test-hooks.js "*) python3 "$(dirname "$TIS_RESOLVER")/hooks_resolve.py" || { git merge --abort; exit 6; }; git add src/app/21-test-hooks.js;; esac
    # rvD 7922528443: #3927 after #3963, the outline row of steps_press_points: #3927's side of the conflicting hunks (#3963 only adds "(#3932)", which #3927's row already names)
    case "$n: $u " in "3927:"*" test/steps_press_points_cmd.js "*) d=$(mktemp -d); F=test/steps_press_points_cmd.js; git show :1:$F > $d/b; git show :2:$F > $d/o; git show :3:$F > $d/t; git merge-file --theirs $d/o $d/b $d/t || true; cp $d/o $F; rm -rf $d; git add $F; echo "  $F: #3927's side of the outline row (rvD 7922528443)";; esac
    # tools/glide_perf.js (#3928 after #3964): #3928 adds the rat12/rat16 run lines beside the line #3964 changed (cbsinall): both kept
    case "$n: $u " in "3928:"*" tools/glide_perf.js "*) python3 "$(dirname "$TIS_RESOLVER")/addline_resolve.py" tools/glide_perf.js || { git merge --abort; exit 6; }; git add tools/glide_perf.js;; esac
    # src/app/19-steps-warm.js (#3963 after #3955): both add calls to svWarmDraws; #3963's block with #3955's svWarmCover after its last call
    case "$n: $u " in "3963:"*" src/app/19-steps-warm.js "*) python3 "$(dirname "$TIS_RESOLVER")/calls_resolve.py" src/app/19-steps-warm.js || { git merge --abort; exit 6; }; git add src/app/19-steps-warm.js;; esac
    case " $u " in *" ci/browser_shards.js "*) resolve_shards || { git merge --abort; exit 6; }; git add ci/browser_shards.js;; esac
    git commit -q --no-edit -m "trial 32ac: merge #$n ($sha)"
  fi
  echo "#$n merged -> $(git rev-parse --short=9 HEAD)"
done
# rvD's train rule (7880862870): t_inverse_size's nc pins (sha1 of the expanded text without a carried colour) are re-pinned
# from the merged tree's own run, both sides' comment lines kept, only while every kb/lean row passes as recorded
if ! node test/t_inverse_size.js > /tmp/tis32ac.$$ 2>&1; then
  python3 "$REPIN" /tmp/tis32ac.$$ || { echo "t_inverse_size: a failure other than an nc pin: back to a worker"; rm -f /tmp/tis32ac.$$; exit 8; }
  node test/t_inverse_size.js > /tmp/tis32ac.$$ 2>&1 || { echo "t_inverse_size still fails after the re-pin"; cat /tmp/tis32ac.$$ | grep FAIL; rm -f /tmp/tis32ac.$$; exit 8; }
  git commit -q -am "trial 32ac: re-pin t_inverse_size's nc pins from the merged tree (rvD's train rule, 7880862870)"
  echo "t_inverse_size: nc pins re-pinned -> $(git rev-parse --short=9 HEAD)"
fi
rm -f /tmp/tis32ac.$$
echo "trial head $(git rev-parse HEAD) (tree $(git rev-parse HEAD^{tree}))"
if [ -n "$WANT" ]; then [ "$(git rev-parse HEAD)" = "$WANT" ] && echo "trial 32ac reproduced: $WANT" || { echo "MISMATCH: $(git rev-parse HEAD) != $WANT"; exit 7; }; fi
