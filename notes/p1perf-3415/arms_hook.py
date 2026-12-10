import sys
root = sys.argv[1]
p = root + '/src/app/21-test-hooks.js'
s = open(p).read()
anchor = "  /** @type {any} */ (window).__cmwSvKey = (b, t, whole, src = 0) => {"
assert s.count(anchor) == 1
hook = r"""  // (scratch #3415: the CPU twin of the key over every preimage, for the fade's forms. A form's key of root z (pixel w) at
  // the fade's factor f: 'radius' (r = f), 'weight' (w = f), 'cap<P>' (f min(P, max(0, log2(rs / d))) per fading point,
  // unweighted otherwise). svTwin(b, t) -> { roots(w, seeds), D(form, z, f), k }
  const svTwin = (b, t) => {
    const k = svSheetKeyAt(b, t), P = svPoleTracks(b, svSheetKey(b).win), G = P.Ft(t), win = k.win;
    const cx = (win.x0 + win.x1) / 2, cy = (win.y0 + win.y1) / 2, hw = 1.5 * (win.x1 - win.x0), hh = 1.5 * (win.y1 - win.y0);
    const newton = (z0, w) => { let z = z0; try { for (let it = 0; it < 50; it++) { const f = CX.sub(G(z), w), h = 1e-7 * (1 + CX.abs(z)), df = CX.div(CX.sub(G(CX.add(z, C(h, 0))), G(z)), C(h, 0)), dz = CX.div(f, df); if (!CX.isFin(dz)) return null; z = CX.sub(z, dz); if (CX.abs(dz) < 1e-12 * (1 + CX.abs(z))) return CX.abs(CX.sub(G(z), w)) < 1e-8 * (1 + CX.abs(w)) ? z : null; } } catch (e) { return null; } return null; };
    const seedGrid = [];
    for (let i = 0; i <= 30; i++) for (let j = 0; j <= 30; j++) seedGrid.push(C(cx - hw + (2 * hw * i) / 30, cy - hh + (2 * hh * j) / 30));
    for (const q of k.sing || []) for (const rad of [1e-3, 1e-2, 0.05, 0.2, 0.5]) for (let a = 0; a < 16; a++) seedGrid.push(C(q.re + rad * Math.cos(a * Math.PI / 8), q.im + rad * Math.sin(a * Math.PI / 8)));
    const solve = (w, seeds) => { const out = []; for (const z0 of seeds) { const z = newton(z0, w); if (z && !out.some((q) => CX.abs(CX.sub(q, z)) < 1e-6 * (1 + CX.abs(z)))) out.push(z); } return out; };
    const roots = (w, prev) => { let r = prev ? solve(w, prev) : []; if (!prev || r.length < prev.length) r = solve(w, (prev || []).concat(seedGrid)); return r; };
    const D = (form, z, f) => {
      let d0 = Math.log2(1 + Math.hypot(z.re - cx, z.im - cy) / k.R);
      for (const q of k.sing || []) {
        const dist = CX.abs(CX.sub(z, q));
        if (q.r === undefined) { d0 += Inverse.keyTerm(k.rs, q, dist); continue; }
        if (form === 'radius') d0 += Inverse.keyTerm(k.rs, Object.assign(C(q.re, q.im), { r: f }), dist);
        else if (form === 'weight') d0 += Inverse.keyTerm(k.rs, Object.assign(C(q.re, q.im), { w: f, r: 1 }), dist);
        else { const cap = +form.slice(3); d0 += f * Math.min(cap, Math.max(0, Math.log2(k.rs / dist))); }
      }
      return d0;
    };
    return { k, roots, D };
  };
  // per pixel of an nx x ny grid over the pane: for each form, its winner as f runs through fs; the counts by number of
  // changes, of pixels that change back to a root they left (flip-backs), and for 'tau' the pixels whose start winner
  // (f = fs[0], 'radius') differs from the end winner (f = 0): tau flips each of those once
  /** @type {any} */ (window).__cmwSvArms = (b, t, nx, ny, fs, forms) => {
    const T = svTwin(b, t), v = S.srcView, W = paneL.w, H = paneL.h, out = {};
    for (const fm of forms) out[fm] = { hist: [0, 0, 0, 0, 0], back: 0 };
    let tau = 0, startDiff = {};
    for (const fm of forms) startDiff[fm] = 0;
    for (let j = 0; j < ny; j++) {
      let prev = null;
      for (let i = 0; i < nx; i++) {
        const px = ((i + 0.5) * W) / nx, py = ((j + 0.5) * H) / ny, w = C(v.cx + (px - W / 2) / v.s, v.cy - (py - H / 2) / v.s);
        const rts = T.roots(w, prev);
        prev = rts;
        const arg = (fm, f) => { let best = -1, bd = Infinity; rts.forEach((z, r) => { const d = T.D(fm, z, f); if (d < bd) { bd = d; best = r; } }); return best; };
        const rest = arg('radius', 1);
        for (const fm of forms) {
          let last = -1, flips = 0, back = false;
          const seen = new Set();
          for (const f of fs) { const bst = arg(fm, f); if (last >= 0 && bst !== last) { flips++; if (seen.has(bst)) back = true; } seen.add(bst); last = bst; }
          out[fm].hist[Math.min(4, flips)]++;
          if (back) out[fm].back++;
          if (arg(fm, fs[0]) !== rest) startDiff[fm]++;
        }
        if (arg('radius', 1) !== arg('radius', 0)) tau++;
      }
    }
    return { forms: out, tau1: tau, startDiffersFromRest: startDiff, n: nx * ny };
  };
  // the CPU twin of #3267's stray measure on the frame at the fade factor of each form (fOf[form]): in each column
  // x < x1, the pixels within 12 rows of the axis row whose front sheet is neither the sheet 14 rows above nor the one
  // 14 rows below (a neighbour's sheet followed into the pixel as its nearest root); the stub is the run of such columns
  // from x = 0
  /** @type {any} */ (window).__cmwSvSliver = (b, t, fOf, x1) => {
    const T = svTwin(b, t), v = S.srcView, W = paneL.w, H = paneL.h, ay = Math.round(H / 2 + v.cy * v.s), out = {};
    const forms = Object.keys(fOf);
    for (const fm of forms) out[fm] = { px: 0, cols: [] };
    for (let x = 0; x < x1; x++) {
      let prev = null;
      const col = [];
      for (let y = ay - 26; y <= ay + 26; y++) { const w = C(v.cx + (x + 0.5 - W / 2) / v.s, v.cy - (y + 0.5 - H / 2) / v.s), r = T.roots(w, prev); prev = r; col.push(r); }
      for (const fm of forms) {
        const win = col.map((rts) => { let best = null, bd = Infinity; for (const z of rts) { const d = T.D(fm, z, fOf[fm]); if (d < bd) { bd = d; best = z; } } return best; });
        const near = (rts, z) => { let best = null, bd = Infinity; for (const q of rts) { const d = CX.abs(CX.sub(q, z)); if (d < bd) { bd = d; best = q; } } return best; };
        let n = 0;
        for (let i = 14; i <= 38; i++) {
          const P = win[i], A = win[i - 14], B = win[i + 14];
          if (!P || !A || !B) continue;
          if (near(col[i], A) !== P && near(col[i], B) !== P) n++;
        }
        out[fm].cols.push(n);
        out[fm].px += n;
      }
    }
    const res = {};
    for (const fm of forms) { let stub = 0; while (stub < out[fm].cols.length && out[fm].cols[stub] > 0) stub++; res[fm] = { px: out[fm].px, stub, f: fOf[fm] }; }
    return res;
  };
"""
s = s.replace(anchor, hook + anchor)
open(p, 'w').write(s)
print('ok')
