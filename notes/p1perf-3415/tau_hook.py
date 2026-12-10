import sys
root = sys.argv[1]
p = root + '/src/app/21-test-hooks.js'
s = open(p).read()
anchor = "  /** @type {any} */ (window).__cmwSvKey = (b, t, whole, src = 0) => {"
assert s.count(anchor) == 1
hook = r"""  // (scratch #3415: tau on an nx x ny grid over the pane. Per pixel: A, the start key's winner (fading points at r = 1),
  // Z, the end key's (without them), and tau = (D_Z^s - D_A^s) / ((D_Z^s - D_A^s) + (D_A^e - D_Z^e)), 0 where A = Z.
  // Neighbouring pixels (right and down) are an edge pair where A or Z changes between them (a neighbour's sheet
  // followed into the pixel as its nearest root); the |dtau| of edge and smooth pairs, and over lam in 0..1 by
  // 1/nl, the share of front pairs (one pixel switched, the other not) that are edge pairs)
  /** @type {any} */ (window).__cmwSvTau = (b, t, nx, ny, nl) => {
    const T = svTwin(b, t), v = S.srcView, W = paneL.w, H = paneL.h, cells = [];
    for (let j = 0; j < ny; j++) {
      let prev = null;
      for (let i = 0; i < nx; i++) {
        const px = ((i + 0.5) * W) / nx, py = ((j + 0.5) * H) / ny, w = C(v.cx + (px - W / 2) / v.s, v.cy - (py - H / 2) / v.s);
        const rts = T.roots(w, prev);
        prev = rts;
        let A = null, Z = null, dA = Infinity, dZ = Infinity;
        for (const z of rts) { const s1 = T.D('radius', z, 1), e1 = T.D('radius', z, 0); if (s1 < dA) { dA = s1; A = z; } if (e1 < dZ) { dZ = e1; Z = z; } }
        let tau = 0;
        if (A && Z && A !== Z) { const num = T.D('radius', Z, 1) - T.D('radius', A, 1), den = num + (T.D('radius', A, 0) - T.D('radius', Z, 0)); tau = den > 0 ? num / den : 0; }
        cells.push({ rts, A, Z, tau });
      }
    }
    const near = (rts, z) => { let best = null, bd = Infinity; for (const q of rts) { const d = CX.abs(CX.sub(q, z)); if (d < bd) { bd = d; best = q; } } return best; };
    const pairs = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = cells[j * nx + i];
      for (const [di, dj] of [[1, 0], [0, 1]]) {
        if (i + di >= nx || j + dj >= ny) continue;
        const d = cells[(j + dj) * nx + i + di];
        if (!c.A || !d.A) continue;
        const edge = near(d.rts, c.A) !== d.A || near(d.rts, c.Z) !== d.Z;
        pairs.push({ edge, dt: Math.abs(c.tau - d.tau), t1: c.tau, t2: d.tau });
      }
    }
    const q = (arr, p) => { if (!arr.length) return null; const a = arr.slice().sort((x, y) => x - y); return +a[Math.min(a.length - 1, Math.floor(p * a.length))].toFixed(4); };
    const e = pairs.filter((p) => p.edge).map((p) => p.dt), sm = pairs.filter((p) => !p.edge).map((p) => p.dt);
    let front = 0, frontEdge = 0;
    for (let l = 0; l <= nl; l++) { const lam = l / nl; for (const p of pairs) { if ((p.t1 <= lam) !== (p.t2 <= lam)) { front++; if (p.edge) frontEdge++; } } }
    const taus = cells.map((c) => c.tau);
    return { n: cells.length, AeqZ: cells.filter((c) => c.A === c.Z).length, edgePairs: e.length, smoothPairs: sm.length,
      edgeDt: { median: q(e, 0.5), p95: q(e, 0.95), max: q(e, 1) }, smoothDt: { median: q(sm, 0.5), p95: q(sm, 0.95), max: q(sm, 1) },
      frontPairs: front, frontOnEdges: front ? +(frontEdge / front).toFixed(4) : null, tau: { p5: q(taus, 0.05), median: q(taus, 0.5), p95: q(taus, 0.95) } };
  };
  // (scratch #3415: #3267's stray measure on the CPU twin under the tau switch at lam: a pixel shows Z where
  // tau <= lam, else A; the same columns, rows and neighbours as __cmwSvSliver)
  /** @type {any} */ (window).__cmwSvSliverTau = (b, t, lam, x1) => {
    const T = svTwin(b, t), v = S.srcView, W = paneL.w, H = paneL.h, ay = Math.round(H / 2 + v.cy * v.s), cols = [];
    const near = (rts, z) => { let best = null, bd = Infinity; for (const q of rts) { const d = CX.abs(CX.sub(q, z)); if (d < bd) { bd = d; best = q; } } return best; };
    const shown = (rts) => {
      let A = null, Z = null, dA = Infinity, dZ = Infinity;
      for (const z of rts) { const s1 = T.D('radius', z, 1), e1 = T.D('radius', z, 0); if (s1 < dA) { dA = s1; A = z; } if (e1 < dZ) { dZ = e1; Z = z; } }
      if (!A || A === Z) return A;
      const num = T.D('radius', Z, 1) - T.D('radius', A, 1), den = num + (T.D('radius', A, 0) - T.D('radius', Z, 0)), tau = den > 0 ? num / den : 0;
      return tau <= lam ? Z : A;
    };
    let px = 0;
    for (let x = 0; x < x1; x++) {
      let prev = null;
      const col = [];
      for (let y = ay - 26; y <= ay + 26; y++) { const w = C(v.cx + (x + 0.5 - W / 2) / v.s, v.cy - (y + 0.5 - H / 2) / v.s), r = T.roots(w, prev); prev = r; col.push(r); }
      const win = col.map(shown);
      let n = 0;
      for (let i = 14; i <= 38; i++) { const P = win[i], A = win[i - 14], B = win[i + 14]; if (P && A && B && near(col[i], A) !== P && near(col[i], B) !== P) n++; }
      cols.push(n);
      px += n;
    }
    let stub = 0;
    while (stub < cols.length && cols[stub] > 0) stub++;
    return { px, stub, lam };
  };
"""
s = s.replace(anchor, hook + anchor)
open(p, 'w').write(s)
print('ok')
