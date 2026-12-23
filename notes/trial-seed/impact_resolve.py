# ci/impact.js: resolves only conflicts where each side changed one line's {a,b,...} brace list and nothing else on it;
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
