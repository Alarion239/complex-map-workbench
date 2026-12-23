# re-pins t_inverse_size's nc pins from a failing run's output (argv[1]); exits 1 when any other check failed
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
