# Writes train 32ac's trial script (trial32ac.sh) and its resolvers into this file's directory. Nothing else.
# Usage: python3 make_trial32ac.py, then PRS32AC="..." WANT=<sha> bash trial32ac.sh "$PWD" from the checkout.
import os
d = os.path.dirname(os.path.abspath(__file__))
F = {}
F['trial32ac.sh'] = r'''#!/bin/bash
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
'''
F['hooks_resolve.py'] = r'''# src/app/21-test-hooks.js: resolves a conflict only where theirs is the base with text inserted (nothing deleted or rewritten)
# and each insertion's preceding base context appears exactly once in ours; the insertion goes in after that context.
# Failing that, it splits each line into its `if (o && ...` clauses: where all three sides have the same clause count and
# no clause is changed by both sides, each changed clause is taken from the side that changed it.
# Any other conflict is refused (exit 1).
import difflib, re, subprocess, sys
F = 'src/app/21-test-hooks.js'
subprocess.run(['git', 'checkout', '-q', '--conflict=diff3', F], check=True)
out, st, ours, base, theirs, n = [], 0, [], [], [], 0
def clauses(O, B, T):
    res = []
    for o_, b_, t_ in zip(O, B, T):
        sp = lambda x: re.split(r'(?= if \(o && )', x)
        o, b, t = sp(o_), sp(b_), sp(t_)
        if not (len(o) == len(b) == len(t)): return None
        line = []
        for co, cb, ct in zip(o, b, t):
            if co != cb and ct != cb and co != ct: return None
            line.append(ct if co == cb else co)
            if co != cb and ct != cb: pass
            elif co != cb: print(f'  {F}: kept ours clause {co[:60]!r}...')
            elif ct != cb: print(f'  {F}: took theirs clause {ct[:60]!r}...')
        res.append(''.join(line))
    return res
def resolve(o, b, t):
    c = clauses(o, b, t)
    if c is not None and c != o: return c
    o, b, t = '\n'.join(o), '\n'.join(b), '\n'.join(t)
    sm = difflib.SequenceMatcher(None, b, t, autojunk=False)
    ins = []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == 'equal': continue
        if tag != 'insert': print(f'{F}: theirs {tag}s base text at {i1}: refused'); sys.exit(1)
        ins.append((i1, t[j1:j2]))
    for i1, s in reversed(ins):
        for k in (120, 200, 400, 800):
            ctx = b[max(0, i1 - k):i1]
            if o.count(ctx) == 1: break
        else: print(f'{F}: no unique anchor for an insertion: refused'); sys.exit(1)
        p = o.index(ctx) + len(ctx)
        o = o[:p] + s + o[p:]
        print(f'  {F}: inserted theirs {s[:60]!r}... after a {len(ctx)}-char anchor')
    return o.split('\n')
for l in open(F).read().split('\n'):
    if st == 0 and l.startswith('<<<<<<< '): st, ours, base, theirs = 1, [], [], []; continue
    if st == 1 and l.startswith('||||||| '): st = 2; continue
    if st in (1, 2) and l == '=======': st = 3; continue
    if st == 3 and l.startswith('>>>>>>> '):
        if len(base) != len(theirs) or len(base) != len(ours): print(f'{F}: line counts differ in a conflict: refused'); sys.exit(1)
        out += resolve(ours, base, theirs); st = 0; n += 1; continue
    (out, ours, base, theirs)[st].append(l)
if st: print(f'{F}: unterminated conflict'); sys.exit(1)
open(F, 'w').write('\n'.join(out)); print(f'{F}: resolved ({n} insert-only conflicts)')
'''
F['impact_resolve.py'] = r'''# ci/impact.js: resolves only conflicts where each side changed one line's {a,b,...} brace list and nothing else on it;
# the result is ours' list plus theirs' additions minus theirs' removals (sorted when all three lists are sorted).
import subprocess, sys, tempfile, os
F = 'ci/impact.js'
def stage(n): return subprocess.run(['git', 'show', f':{n}:{F}'], capture_output=True, text=True, check=True).stdout
d = tempfile.mkdtemp()
for n, nm in ((1, 'b'), (2, 'o'), (3, 't')): open(os.path.join(d, nm), 'w').write(stage(n))
r = subprocess.run(['git', 'merge-file', '-p', '--diff3', os.path.join(d, 'o'), os.path.join(d, 'b'), os.path.join(d, 't')], capture_output=True, text=True)
lines = r.stdout.split('\n'); out = []; i = 0; n = 0
def sp(l):
    a = l.index('{'); z = l.index('}', a); return l[:a], l[a+1:z].split(','), l[z+1:]
while i < len(lines):
    l = lines[i]
    if not l.startswith('<<<<<<< '): out.append(l); i += 1; continue
    j = i + 1; O = []; B = []; T = []; cur = O
    while not lines[j].startswith('>>>>>>> '):
        if lines[j].startswith('||||||| '): cur = B
        elif lines[j] == '=======': cur = T
        else: cur.append(lines[j])
        j += 1
    # a conflict of several lines is resolved line by line, only when the three sides have the same lines in the same
    # places and each line is unchanged or changed in its brace list alone
    if not (len(O) == len(B) == len(T) >= 1): print(f'{F}: a conflict has different line counts on its sides: refused'); sys.exit(1)
    for o_, b_, t_ in zip(O, B, T):
        if o_ == b_ == t_: out.append(o_); continue
        (po, lo, so), (pb, lb, sb), (pt, lt, st) = sp(o_), sp(b_), sp(t_)
        if not (po == pb == pt and so == sb == st): print(f'{F}: a conflict changes more than a brace list: refused'); sys.exit(1)
        res = [e for e in lo if not (e in lb and e not in lt)] + [e for e in lt if e not in lb and e not in lo]
        if lo == sorted(lo) and lb == sorted(lb) and lt == sorted(lt): res = sorted(res)
        out.append(po + '{' + ','.join(res) + '}' + so); n += 1
    i = j + 1
open(F, 'w').write('\n'.join(out)); print(f'{F}: resolved ({n} brace-list unions)')
'''
F['tis_resolve.py'] = r'''# test/t_inverse_size.js in a merge conflict: comment-only hunks keep ours plus theirs' additions (minus theirs' removals);
# PROGRAMS-row hunks merge each row by name, field by field (nc, kb, lean, per view): the side that changed a field wins,
# and where both changed it ours stays (nc is then re-pinned from the merged tree's run; kb/lean must pass as recorded).
# Any other hunk, or rows that differ outside those fields, is refused.
import re, subprocess, sys, tempfile, os
F = 'test/t_inverse_size.js'
def stage(n): return subprocess.run(['git', 'show', f':{n}:{F}'], capture_output=True, text=True, check=True).stdout
d = tempfile.mkdtemp()
for n, nm in ((1, 'b'), (2, 'o'), (3, 't')): open(os.path.join(d, nm), 'w').write(stage(n))
r = subprocess.run(['git', 'merge-file', '-p', '--diff3', os.path.join(d, 'o'), os.path.join(d, 'b'), os.path.join(d, 't')], capture_output=True, text=True)
ROW = re.compile(r"^  \{ name: '([^']+)'")
FIELD = {k: re.compile(k + r": \{ plane: ([^,]+), globe: ([^ }]+) \}") for k in ('nc', 'kb', 'lean')}
def fields(l): return {k: rx.search(l).groups() for k, rx in FIELD.items()}
def skel(l):
    for k, rx in FIELD.items(): l = rx.sub(k + ': {}', l)
    return l
out, st, O, B, T, n = [], 0, [], [], [], 0
def merge_block(O, B, T):
    if all(l.lstrip().startswith('//') for l in O + B + T):
        rem = [l for l in B if l not in T]
        res = [l for l in O if l not in rem]
        return res + [l for l in T if l not in B and l not in res]
    if not all(ROW.match(l) for l in O + B + T): raise SystemExit(f'{F}: a hunk mixes rows with other lines: refused')
    by = lambda L: {ROW.match(l).group(1): l for l in L}
    bo, bb, bt = by(O), by(B), by(T)
    res = []
    for name, lo in bo.items():
        lb, lt = bb.get(name), bt.get(name)
        if lt is None: 
            if lb is None: res.append(lo)
            continue                      # theirs removed it
        if lb is None: raise SystemExit(f'{F}: row {name!r} added on both sides: refused')
        if not (skel(lo) == skel(lb) == skel(lt)): raise SystemExit(f'{F}: row {name!r} differs outside nc/kb/lean: refused')
        fo, fb, ft = fields(lo), fields(lb), fields(lt)
        line = lo
        for k in FIELD:
            v = []
            for i in (0, 1):
                v.append(fo[k][i] if ft[k][i] == fb[k][i] else ft[k][i] if fo[k][i] == fb[k][i] else fo[k][i])
            line = FIELD[k].sub(f'{k}: {{ plane: {v[0]}, globe: {v[1]} }}', line)
        res.append(line)
    res += [l for nm, l in bt.items() if nm not in bo and nm not in bb]
    return res
for l in r.stdout.split('\n'):
    if st == 0 and l.startswith('<<<<<<< '): st, O, B, T = 1, [], [], []; continue
    if st == 1 and l.startswith('||||||| '): st = 2; continue
    if st in (1, 2) and l == '=======': st = 3; continue
    if st == 3 and l.startswith('>>>>>>> '): out += merge_block(O, B, T); st = 0; n += 1; continue
    (out, O, B, T)[st].append(l)
if st: raise SystemExit(f'{F}: unterminated conflict')
open(F, 'w').write('\n'.join(out)); print(f'  {F}: resolved field-wise ({n} hunks)')
'''
F['tis_repin.py'] = r'''# re-pins t_inverse_size's nc pins from a failing run's output (argv[1]); exits 1 when any other check failed
import re, sys, json
F = 'test/t_inverse_size.js'
fails = [l for l in open(sys.argv[1]).read().split('\n') if l.startswith('FAIL ')]
RX = re.compile(r"^FAIL (.*) \((plane|globe)\): the program without a carried colour is unchanged \(expanded text sha1 (\w+)\) (\{.*\})$")
txt = open(F).read().split('\n'); n = 0
for f in fails:
    m = RX.match(f)
    if not m: print('not an nc pin: ' + f[:200]); sys.exit(1)
    name, view, old, new = m.group(1), m.group(2), m.group(3), json.loads(m.group(4))['sha1']
    i = [k for k, l in enumerate(txt) if l.startswith(f"  {{ name: '{name}'")]
    if len(i) != 1: print(f'row {name!r} not found once'); sys.exit(1)
    l = txt[i[0]]; a = l.index('nc: {'); b = l.index('}', a)
    seg = l[a:b].replace(f"{view}: '{old}'", f"{view}: '{new}'")
    txt[i[0]] = l[:a] + seg + l[b:]; n += 1
    print(f'  re-pinned {name} ({view}): {old} -> {new}')
open(F, 'w').write('\n'.join(txt)); print(f'  {n} nc pins re-pinned')
'''
F['addline_resolve.py'] = r'''# Resolves a file's conflicts only of this shape: the base part is lines B; one side keeps B unchanged and adds whole new
# lines around it; the other side changes B. The result is the adding side's lines with B replaced by the changing side's.
# Anything else is refused. Usage: python3 addline_resolve.py <file>
import subprocess, sys, tempfile, os
F = sys.argv[1]
def stage(n): return subprocess.run(['git', 'show', f':{n}:{F}'], capture_output=True, text=True, check=True).stdout
d = tempfile.mkdtemp()
for n, nm in ((1, 'b'), (2, 'o'), (3, 't')): open(os.path.join(d, nm), 'w').write(stage(n))
r = subprocess.run(['git', 'merge-file', '-p', '--diff3', os.path.join(d, 'o'), os.path.join(d, 'b'), os.path.join(d, 't')], capture_output=True, text=True)
lines = r.stdout.split('\n'); out = []; i = 0; n = 0
def sub(seq, b):
    for k in range(len(seq) - len(b) + 1):
        if seq[k:k + len(b)] == b: return k
    return -1
while i < len(lines):
    l = lines[i]
    if not l.startswith('<<<<<<< '): out.append(l); i += 1; continue
    j = i + 1; O = []; B = []; T = []; cur = O
    while not lines[j].startswith('>>>>>>> '):
        if lines[j].startswith('||||||| '): cur = B
        elif lines[j] == '=======': cur = T
        else: cur.append(lines[j])
        j += 1
    if not B: print(f'{F}: a conflict with an empty base: refused'); sys.exit(1)
    kt, ko = sub(T, B), sub(O, B)
    if kt >= 0 and ko < 0: res = T[:kt] + O + T[kt + len(B):]
    elif ko >= 0 and kt < 0: res = O[:ko] + T + O[ko + len(B):]
    else: print(f'{F}: a conflict not of the add-lines/change-line shape: refused'); sys.exit(1)
    out += res; n += 1; i = j + 1
open(F, 'w').write('\n'.join(out)); print(f'{F}: resolved ({n} add-lines/change-line conflicts)')
'''
F['calls_resolve.py'] = r'''# Resolves conflicts in the file given as argv[1] where both sides only add calls to one call list: ours is the base with
# calls appended (its comment unchanged), and theirs keeps every base call in order. Result: theirs, with ours' appended
# calls after theirs' last call. Any other conflict is refused (exit 1).
import re, subprocess, sys
F = sys.argv[1]
subprocess.run(['git', 'checkout', '-q', '--conflict=diff3', F], check=True)
CALL = re.compile(r'\b(\w+)\([^()]*\);')
def calls(lines): return CALL.findall('\n'.join(lines))
def resolve(o, b, t):
    co, cb, ct = calls(o), calls(b), calls(t)
    strip = lambda ls: re.sub(r'\s+', ' ', CALL.sub('', '\n'.join(ls)))
    if strip(o) != strip(b) or co[:len(cb)] != cb: print(f'{F}: ours is not the base with calls appended: refused'); sys.exit(1)
    if [c for c in ct if c in cb] != cb: print(f'{F}: theirs drops or reorders base calls: refused'); sys.exit(1)
    add = [m for m in CALL.finditer('\n'.join(o))][len(cb):]
    if any(m.group(1) in ct for m in add): print(f'{F}: both sides add the same call: refused'); sys.exit(1)
    tt = '\n'.join(t); last = list(CALL.finditer(tt))[-1]
    ins = ''.join(' ' + m.group(0) for m in add)
    print(f'  {F}: theirs plus ours{ins}')
    return (tt[:last.end()] + ins + tt[last.end():]).split('\n')
out, st, parts, n = [], 0, ([], [], []), 0
for l in open(F).read().split('\n'):
    if st == 0 and l.startswith('<<<<<<< '): st, parts = 1, ([], [], []); continue
    if st == 1 and l.startswith('||||||| '): st = 2; continue
    if st in (1, 2) and l == '=======': st = 3; continue
    if st == 3 and l.startswith('>>>>>>> '): out += resolve(parts[0], parts[1], parts[2]); st = 0; n += 1; continue
    if st == 0: out.append(l)
    else: parts[st - 1].append(l)
if st: print(f'{F}: unterminated conflict'); sys.exit(1)
open(F, 'w').write('\n'.join(out)); print(f'{F}: resolved ({n} call-list conflicts)')
'''
F['hooks_clause3.py'] = r'''# src/app/21-test-hooks.js, for a merge whose virtual base itself conflicts on the __cmwSteps line: merges that line clause by
# clause against the base revision given as argv[1] (theirs' fork point). Theirs may only insert clauses; each goes in after
# the clause that precedes it in theirs, which must appear exactly once in ours. Ours' line otherwise stays as it is.
# The file must hold exactly one outer conflict and it must be on that line; anything else is refused (exit 1).
import re, subprocess, sys, difflib
F = 'src/app/21-test-hooks.js'; BASE = sys.argv[1]
KEY = '(window).__cmwSteps = (o) =>'
def line(spec):
    t = subprocess.run(['git', 'show', f'{spec}:{F}'], capture_output=True, text=True, check=True).stdout.split('\n')
    c = [l for l in t if KEY in l]
    if len(c) != 1: print(f'{F}: {spec} has {len(c)} hook lines: refused'); sys.exit(1)
    return c[0]
sp = lambda s: re.split(r'(?= if \(o && )', s)
o, b, t = sp(line(':2')), sp(line(BASE)), sp(line(':3'))
res = list(o)
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, b, t, autojunk=False).get_opcodes():
    if tag == 'equal': continue
    if tag != 'insert': print(f'{F}: theirs {tag}s base clauses: refused'); sys.exit(1)
    new = [c for c in t[j1:j2] if c not in res]
    if not new: continue
    prev = t[j1 - 1]
    if res.count(prev) != 1: print(f'{F}: no unique anchor clause for theirs {new[0][:50]!r}: refused'); sys.exit(1)
    k = res.index(prev) + 1; res[k:k] = new
    for c in new: print(f'  {F}: inserted theirs clause {c[:60]!r}')
L = open(F).read().split('\n')
s = [i for i, l in enumerate(L) if l.startswith('<<<<<<< ')]; e = [i for i, l in enumerate(L) if l.startswith('>>>>>>> ')]
if len(s) != 1 or len(e) != 1 or not any(KEY in l for l in L[s[0]:e[0]]): print(f'{F}: not one conflict on the hook line: refused'); sys.exit(1)
L[s[0]:e[0] + 1] = [''.join(res)]
open(F, 'w').write('\n'.join(L)); print(f'{F}: resolved (hook line clause-merged against {BASE[:9]})')
'''
for n, t in F.items():
    open(os.path.join(d, n), 'w').write(t)
os.chmod(os.path.join(d, 'trial32ac.sh'), 0o755)
print('wrote', ', '.join(F))
