# Where do the two frames (a: fragment pass, b: transform-feedback pass) differ? Split the differing pixels by
# whether the pixel is "background" (low saturation, light: the page's grey gradient and the floor's grid) or
# "surface" (saturated colour). Also write an amplified diff (x100) for viewing.
import sys, os
from PIL import Image
d = sys.argv[1]; out = sys.argv[2]
for f in sorted(os.listdir(d)):
    if not f.endswith('-a.png'): continue
    base = f[:-6]
    a = Image.open(os.path.join(d, f)).convert('RGBA'); b = Image.open(os.path.join(d, base + '-b.png')).convert('RGBA')
    W, H = a.size; pa = a.load(); pb = b.load()
    n = nsurf = nbg = 0; nsurf_tot = 0; maxd = 0; hist = {}
    amp = Image.new('RGB', (W, H)); pm = amp.load()
    rows = set()
    for y in range(H):
        for x in range(W):
            r1, g1, b1, a1 = pa[x, y]; r2, g2, b2, a2 = pb[x, y]
            dd = max(abs(r1 - r2), abs(g1 - g2), abs(b1 - b2), abs(a1 - a2))
            sat = max(r1, g1, b1) - min(r1, g1, b1)
            surf = sat > 40
            nsurf_tot += surf
            if dd:
                n += 1; maxd = max(maxd, dd); hist[dd] = hist.get(dd, 0) + 1
                if surf: nsurf += 1
                else: nbg += 1
                rows.add(y)
            pm[x, y] = (min(255, dd * 100),) * 3
    amp.save(os.path.join(out, base + '-diff-x100.png'))
    print(f'{base:24} differ {n:7} (surface {nsurf:6} of {nsurf_tot:6} surface px; background {nbg:7}) max {maxd} hist {dict(sorted(hist.items()))}')
