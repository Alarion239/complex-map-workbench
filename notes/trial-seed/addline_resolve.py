# Resolves a file's conflicts only of this shape: the base part is lines B; one side keeps B unchanged and adds whole new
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
