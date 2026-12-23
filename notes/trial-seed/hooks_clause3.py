# src/app/21-test-hooks.js, for a merge whose virtual base itself conflicts on the __cmwSteps line: merges that line clause by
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
