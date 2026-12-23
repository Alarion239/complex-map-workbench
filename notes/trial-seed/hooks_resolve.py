# src/app/21-test-hooks.js: resolves a conflict only where theirs is the base with text inserted (nothing deleted or rewritten)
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
