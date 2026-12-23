# test/t_inverse_size.js in a merge conflict: comment-only hunks keep ours plus theirs' additions (minus theirs' removals);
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
