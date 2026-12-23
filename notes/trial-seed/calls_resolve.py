# Resolves conflicts in the file given as argv[1] where both sides only add calls to one call list: ours is the base with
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
