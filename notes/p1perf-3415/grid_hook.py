import sys
root = sys.argv[1]
p = root + '/src/app/21-test-hooks.js'
s = open(p).read()
anchor = "  /** @type {any} */ (window).__cmwSvKey = (b, t, whole, src = 0) => {"
assert s.count(anchor) == 1
hook = r"""  // (scratch #3415: per pixel of an nx x ny grid over the pane, the front sheet's flips as the fading points' factor runs
  // through fs, under three forms of their term: 'radius' (today's: r = f), 'weight' (w = f, r = 1) and 'a' (r = f, with
  // a preimage inside a pole's fit region taking the image-based distance d(w) = (|a| / |w - b|)^(1 / m), blended to
  // |z - p| over the region's outer 30 %). Preimages by Newton, continued from the neighbouring pixel's roots plus a
  // seed grid at each row's start. Returns, per form, the count of pixels by their number of flips)
  /** @type {any} */ (window).__cmwSvFlipGrid = (b, t, nx, ny, fs) => {
    const k = svSheetKeyAt(b, t), P = svPoleTracks(b, svSheetKey(b).win), G = P.Ft(t), win = k.win, v = S.srcView;
    const W = paneL.w, H = paneL.h, cx = (win.x0 + win.x1) / 2, cy = (win.y0 + win.y1) / 2, hw = 1.5 * (win.x1 - win.x0), hh = 1.5 * (win.y1 - win.y0);
    const fading = (k.sing || []).filter((q) => q.r !== undefined);
    const newton = (z0, w) => { let z = z0; try { for (let it = 0; it < 50; it++) { const f = CX.sub(G(z), w), h = 1e-7 * (1 + CX.abs(z)), df = CX.div(CX.sub(G(CX.add(z, C(h, 0))), G(z)), C(h, 0)), dz = CX.div(f, df); if (!CX.isFin(dz)) return null; z = CX.sub(z, dz); if (CX.abs(dz) < 1e-12 * (1 + CX.abs(z))) return CX.abs(CX.sub(G(z), w)) < 1e-8 * (1 + CX.abs(w)) ? z : null; } } catch (e) { return null; } return null; };
    const seedGrid = [];
    for (let i = 0; i <= 30; i++) for (let j = 0; j <= 30; j++) seedGrid.push(C(cx - hw + (2 * hw * i) / 30, cy - hh + (2 * hh * j) / 30));
    for (const q of k.sing || []) for (const rad of [1e-3, 1e-2, 0.05, 0.2, 0.5]) for (let a = 0; a < 16; a++) seedGrid.push(C(q.re + rad * Math.cos(a * Math.PI / 8), q.im + rad * Math.sin(a * Math.PI / 8)));
    const solve = (w, seeds) => { const out = []; for (const z0 of seeds) { const z = newton(z0, w); if (z && !out.some((q) => CX.abs(CX.sub(q, z)) < 1e-6 * (1 + CX.abs(z)))) out.push(z); } return out; };
    // each fading pole's fit, at a small radius, and its region: the largest radius (of 24 from 1e-3 rs up, by 1.25)
    // where the fit is within 10 % of G on 16 points of the circle
    const fits = fading.map((q) => {
      const f = svPoleFit(G, q, 1e-3 * k.rs);
      if (!f) return null;
      const m = Math.round(f.m), a = f.a;
      let R = 0;
      for (let i = 0, rad = 1e-3 * k.rs; i < 24; i++, rad *= 1.25) {
        let ok = true;
        for (let j = 0; j < 16 && ok; j++) { const th = (2 * Math.PI * j) / 16, z = C(q.re + rad * Math.cos(th), q.im + rad * Math.sin(th)); let g = null; try { g = G(z); } catch (e) { g = null; } if (!g || !CX.isFin(g)) { ok = false; break; } const model = a / rad ** m; ok = Math.abs(CX.abs(CX.sub(g, f.b)) - model) <= 0.1 * model; }
        if (!ok) break;
        R = rad;
      }
      return { q, a, m, b: f.b, R };
    });
    const D = (form, z, w, f) => {
      let d0 = Math.log2(1 + Math.hypot(z.re - cx, z.im - cy) / k.R);
      for (const q of k.sing || []) {
        const fad = q.r !== undefined, i = fading.indexOf(q);
        if (!fad) { d0 += Inverse.keyTerm(k.rs, q, CX.abs(CX.sub(z, q))); continue; }
        let dist = CX.abs(CX.sub(z, q));
        if (form === 'a' && fits[i] && fits[i].R > 0 && dist < fits[i].R) {
          const ft = fits[i], dimg = (ft.a / Math.max(1e-300, CX.abs(CX.sub(w, ft.b)))) ** (1 / ft.m), s0 = smoothstep(0.7 * ft.R, ft.R, dist);
          dist = (1 - s0) * dimg + s0 * dist;
        }
        const pt = form === 'weight' ? Object.assign(C(q.re, q.im), { w: f, r: 1 }) : Object.assign(C(q.re, q.im), { r: f });
        d0 += Inverse.keyTerm(k.rs, pt, dist);
      }
      return d0;
    };
    const forms = ['radius', 'a', 'weight'], hist = {}, near = {}, ay = H / 2 + v.cy * v.s;
    for (const fm of forms) { hist[fm] = [0, 0, 0, 0, 0]; near[fm] = 0; }
    let nroots = [], prev = null;
    for (let j = 0; j < ny; j++) {
      prev = null;
      for (let i = 0; i < nx; i++) {
        const px = ((i + 0.5) * W) / nx, py = ((j + 0.5) * H) / ny, w = C(v.cx + (px - W / 2) / v.s, v.cy - (py - H / 2) / v.s);
        let roots = prev ? solve(w, prev) : [];
        if (!prev || roots.length < prev.length) roots = solve(w, (prev || []).concat(seedGrid));
        prev = roots;
        nroots.push(roots.length);
        for (const fm of forms) {
          let last = -1, flips = 0;
          for (const f of fs) {
            let best = -1, bd = Infinity;
            roots.forEach((z, r) => { const d = D(fm, z, w, f); if (d < bd) { bd = d; best = r; } });
            if (last >= 0 && best !== last) flips++;
            last = best;
          }
          hist[fm][Math.min(4, flips)]++;
          if (flips >= 2 && Math.abs(py - ay) <= 12) near[fm]++;
        }
      }
    }
    return { hist, near, fits: fits.map((f) => f && { q: [f.q.re, f.q.im], a: f.a, m: f.m, R: f.R, Rrs: f.R / k.rs }), roots: [Math.min(...nroots), Math.max(...nroots)], n: nx * ny, rs: k.rs };
  };
"""
s = s.replace(anchor, hook + anchor)
open(p, 'w').write(s)
print('ok')
