  // ---------------- the apex grids (a part of the steps view: svPreBoxes makes them, svCarryRegions draws them) ----------------
  // A branch point c of the frame's map inside clipWin where the map has a value (a root's, an algebraic map's critical
  // point: not a pole or a logarithm's point, which the polar ring holds) is the tip of a cut. The whole plane's cells
  // there are h across (clipWin's larger side / 80, svPolarShare's), and the one that holds c straddles the cut's start,
  // which its fix-up cannot split at c itself: it takes one branch whole, a notch at the tip and slivers along the cut's
  // first pixels (z^2, Joukowski and √ at x44, u 2.7: √'s branch points z^4 = -1, #3219). Where that cell lands SV_PRE_PX
  // or more across in the view (svPreCoarse), the disc of radius rA = SV_APEX_R h about c (at most SV_APEX_NEAR of the
  // distance to the frame's nearest other singular point) is drawn by a log-polar grid about c instead (svPreLp over the
  // box of half-side rA about c: its seam on the cut, its rings in to c), at most SV_PRE_MAX of them, the nearest
  // clipWin's centre first:
  // - the grid keeps its rings that start within rA of c (svApexSkip);
  // - the whole plane's mesh leaves out its triangles wholly within rA of c (svApexIn, in svPolarSkip and svPreLpAll),
  //   and the polar ring its cells wholly within it (svPolarOwnSkip). Their triangles that reach into the disc are drawn
  //   in front of the grid (the grid behind the whole plane's mesh, as the preimage grids are, and in front of the
  //   ring), so no point of the disc is left out, and none past it is the grid's: past the disc its rings would cross
  //   the cut where it bends away from the seam's ray, and where the whole plane's mesh draws nothing they would show.
  // Below full opacity every fragment of the grid is a copy (SV_APEX_OWN: its share box empty), dropped where the layer
  // before holds the same point: where the whole plane's mesh or the ring draws its triangles that reach into the disc,
  // theirs is the layer, and where the grid alone draws, its copy is
  const SV_APEX_R = 3, SV_APEX_NEAR = 0.5, SV_APEX_FIT = 0.25, SV_APEX_BISECT = 24, SV_APEX_SPLIT = 2, SV_APEX_GAP = 0.5, SV_APEX_RATE_N = 128, SV_APEX_CELLS = 4096, SV_APEX_OWN = { side: 1, r: 1e30, inset: [1e30, 1e30] };
  // the apex grids among a frame's preimage grids pres: their L (svPreLp's, with apex: rA)
  const svApexOf = (pres) => (pres || []).filter((x) => x.lp && x.lp.apex).map((x) => x.lp);
  // an apex grid's centre this frame (svApexFit's cc), else its own
  const svApexC = (L) => L.cc || L.c;
  // whether the point (x, y) lies within rA of an apex grid's centre (aps: svApexOf's)
  const svApexIn = (aps, x, y) => aps.some((L) => Math.hypot(x - svApexC(L)[0], y - svApexC(L)[1]) < L.apex);
  // (aps' part of a skip key)
  const svApexKey = (aps) => aps.map((L) => [...svApexC(L), L.apex].join(',')).join(';');
  // The branch points in clipWin of glide map H_t o F_{b-1} read on plane src (step b standing for its homotopy at t, as
  // invHomPer's plan), which H_t moves with t where it zooms a step in (arcsin(tz)/t's at 1/t; a root's, a power's and a
  // logarithm's stay put): Inverse.singular's, of that plan. Kept per (src, b, t, chain, clipWin), as a glide's frames
  // and the idle job ask for each t a few times
  const svApexSings = new Map(), SV_APEX_SINGS = 256;
  function svApexSing(b, t, src) {
    const w = clipWin, ck = [src, b, t, chainSig[nSteps()], w.x0, w.x1, w.y0, w.y1].join('|');
    if (svApexSings.has(ck)) return svApexSings.get(ck);
    let out = [];
    try {
      const base = invHomBase(src, b), bs = base.steps && invHomSkeleton(src, b), hk = bs && Inverse.homOps(bs[b - 1], t);
      if (hk && hk.ok) {
        const bh = bs.slice();
        bh[b - 1] = Inverse.homBuilt(bs[b - 1], hk);
        out = Inverse.singular(Inverse.planChain(base.steps, bh, src, b), w, ['branch']).map((e) => e.z);
      }
    } catch (e) { out = []; }
    if (svApexSings.size >= SV_APEX_SINGS) svApexSings.clear();
    svApexSings.set(ck, out);
    return out;
  }
  // The frame's preimage grids pres with each apex grid centred on the frame's own branch point: the one of sing
  // (svApexSing's, at the frame's t) nearest its c, within SV_APEX_FIT of its radius: its centre this frame, cc, and its
  // mesh's origin moved there (its points are relative to it, so the grid moves whole, built for the glide's twentieth).
  // One with no such point is left out of the frame
  function svApexFit(pres, sing) {
    const kept = pres.filter((x) => {
      const L = x.lp;
      if (!L || !L.apex) return true;
      let best = null, bd = SV_APEX_FIT * L.apex;
      for (const p of sing) {
        const d = Math.hypot(p.re - L.c[0], p.im - L.c[1]);
        if (d <= bd) { bd = d; best = p; }
      }
      const r = gpu.get(x.id);
      L.cc = best ? [best.re, best.im] : null;
      if (best && r && r.meshRes) r.meshRes.org = L.cc.slice();
      return !!best;
    });
    svPreLpLast = svPreLpCount(kept, svPreLpLast.map);
    return kept;
  }
  // the apex grids' boxes of a frame's map f at view v in a pw x ph pane, window w, about its branch points br
  // (svApexSing's), singular points sing (svPreLpSing's, for the distance to the nearest other): each {x0, x1, y0, y1, lp}
  // as svPreBoxes' log-polar boxes; a generator that pauses every 64 evaluations of the map
  function* svPreApex(f, v, pw, ph, br, sing, w) {
    const h = Math.max(w.x1 - w.x0, w.y1 - w.y0) / 80, cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, per = sing.per;
    const inner = br.filter((p) => p && CX.isFin(p) && p.re > w.x0 && p.re < w.x1 && p.im > w.y0 && p.im < w.y1)
      .sort((a, b) => Math.hypot(a.re - cx, a.im - cy) - Math.hypot(b.re - cx, b.im - cy));
    const out = [];
    for (const c of inner) {
      if (out.length >= SV_PRE_MAX) break;
      if (out.some((o) => Math.hypot(o.lp.c[0] - c.re, o.lp.c[1] - c.im) < h) || !f(c.re, c.im)) continue;
      // (the nearest other singular point: each one's copy nearest c)
      let d = Infinity;
      for (const p0 of [...sing, ...br]) {
        if (!p0 || !CX.isFin(p0)) continue;
        const p = svPerNear(p0, per, c.re, c.im), e = Math.hypot(p.re - c.re, p.im - c.im);
        if (e > 1e-9 * (1 + CX.abs(c))) d = Math.min(d, e);
      }
      const rA = Math.min(SV_APEX_R * h, SV_APEX_NEAR * d);
      if (!(rA > 0) || !svPreCoarse([c.re, c.im], f, v.s, 0)) continue;
      const b = { x0: c.re - rA, x1: c.re + rA, y0: c.im - rA, y1: c.im + rA };
      const lp = yield* svPreLp(b, f, v, pw, ph, [c]);
      if (!lp) continue;
      // (the whole turn from a seam on each ring, svApexSeams, in steps of log r and of angle that the map lands SV_LP_PX
      // long at its largest rate on the disc's edge, svApexRate: a root's cells land widest there, as its rate times r
      // grows as the square root of r, and svPreLp's steps, from its rates' SV_LP_Q quantile, leave the edge's cells
      // wider, their edges' images bending more than a pixel off their chords; at most SV_APEX_CELLS cells)
      const R = yield* svApexRate(f, c, rA);
      if (!(R > 0)) continue;
      const D0 = SV_LP_PX / (v.s * R), D = D0 * Math.max(1, Math.sqrt(2 * Math.PI * Math.log(lp.r2 / lp.r1) / SV_APEX_CELLS) / D0);
      const NT = Math.max(SV_LP_MIN, Math.ceil(2 * Math.PI / D)), dt = (2 * Math.PI - 2 * SV_LP_EPS) / NT;
      // (the rings doubled while the wedge about the cut is a pixel or more wide, at most SV_APEX_SPLIT times)
      let NR = Math.max(SV_LP_MIN, Math.ceil(Math.log(lp.r2 / lp.r1) / D)), seams = null;
      for (let m = 0; m <= SV_APEX_SPLIT; m++, NR *= 2) {
        seams = yield* svApexSeams(f, c, lp.r1, Math.log(lp.r2 / lp.r1) / NR, NR, NT, lp.seam, dt, v.s);
        if (seams.gap < SV_APEX_GAP) break;
      }
      const L = Object.assign(lp, { apex: rA, NR: seams.t0s.length - 1, NT, t0: seams.t0s[0], t1: seams.t0s[0] + NT * seams.dts[0], seams: seams.t0s, dts: seams.dts, gap: seams.gap });
      out.push(Object.assign(b, { lp: L }));
    }
    return out;
  }
  // the map's largest rate on the circle of radius r about c, per unit of log r (a conformal map's steps outward and
  // anticlockwise alike): its anticlockwise step over SV_APEX_RATE_N angles, each over its angle, but where the step jumps
  // (SV_LP_JUMP times its outward one: the cut). A generator that pauses every 64 evaluations of the map
  function* svApexRate(f, c, r) {
    const at = (rr, a) => f(c.re + rr * Math.cos(a), c.im + rr * Math.sin(a)), gap = (p, q) => CX.abs(CX.sub(p, q)), d = 1e-3;
    let R = 0;
    for (let k = 0; k < SV_APEX_RATE_N; k++) {
      const a = 2 * Math.PI * (k + 0.5) / SV_APEX_RATE_N, p = at(r, a), q = at(r, a + d), o = at(r * Math.exp(d), a);
      if (p && q && o && gap(p, q) <= SV_LP_JUMP * gap(p, o)) R = Math.max(R, gap(p, q) / d, gap(p, o) / d);
      if (k % 21 === 20) yield;
    }
    return R;
  }
  // the seam of an apex grid about c (its NR + 1 rings from r1, a step dl of log r apart; NT columns), the cut from c as it
  // bends away from the ray of svPreLp's seam0 (through the steps before the root, z^2 and Joukowski's): the cut's angle
  // on each ring and halfway between rings, each from the one before, the jump between two points SV_LP_JUMP times the
  // map's step beside it, bisected SV_APEX_BISECT times within a step dt either way (else the angle before kept: no cut
  // found there). Each ring's first column starts its margin past the cut and its last ends its margin short of it: the
  // most the cut lies off the straight edge to the next ring or from the one before, halfway, and the bisection's width,
  // so no cell reaches across the cut, and the wedge about it that no cell draws is the margin's image wide (gap, in
  // view px at scale s: sub-pixel where the rings are fine enough). -> {t0s, dts, gap}: each ring's first angle and
  // column step. A generator that pauses every 64 evaluations of the map
  function* svApexSeams(f, c, r1, dl, NR, NT, seam0, dt, s) {
    const at = (r, a) => f(c.re + r * Math.cos(a), c.im + r * Math.sin(a)), gap = (p, q) => CX.abs(CX.sub(p, q));
    const cut = [], w = [];
    let th = seam0, n = 0;
    for (let k = 0; k <= 2 * NR; k++) {
      const r = r1 * Math.exp(k * dl / 2);
      let a = th - dt, e = th + dt, fa = at(r, a), fe = at(r, e);
      const fb = at(r, th - 2 * dt), fb2 = at(r, th - dt);
      if (fa && fe && fb && fb2) {
        for (let m = 0; m < SV_APEX_BISECT; m++) {
          const mid = (a + e) / 2, fm = at(r, mid);
          if (!fm) break;
          if (gap(fm, fa) <= gap(fm, fe)) { a = mid; fa = fm; } else { e = mid; fe = fm; }
        }
        // (a jump: the two sides SV_LP_JUMP times as far apart, over their angle, as the step beside them over its)
        if (gap(fa, fe) / (e - a) > SV_LP_JUMP * gap(fb, fb2) / dt) th = (a + e) / 2;
      }
      cut.push(th); w.push(e - a);
      n += SV_APEX_BISECT + 4;
      if (n >= 64) { n = 0; yield; }
    }
    // (halfway between rings i and i + 1, the straight edge's angle: the point of the chord between the cut's points on
    // the two rings at that radius)
    const chordAt = (i) => {
      const ra = r1 * Math.exp(i * dl), rb = ra * Math.exp(dl), rm = ra * Math.exp(dl / 2), A = [ra * Math.cos(cut[2 * i]), ra * Math.sin(cut[2 * i])], B = [rb * Math.cos(cut[2 * i + 2]), rb * Math.sin(cut[2 * i + 2])];
      const D = [B[0] - A[0], B[1] - A[1]], qa = D[0] * D[0] + D[1] * D[1], qb = 2 * (A[0] * D[0] + A[1] * D[1]), qc = ra * ra - rm * rm;
      const l = (-qb + Math.sqrt(Math.max(0, qb * qb - 4 * qa * qc))) / (2 * qa), P = [A[0] + l * D[0], A[1] + l * D[1]];
      return Math.atan2(P[1], P[0]);
    };
    const off = (x) => Math.abs(((x + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
    const dev = Array.from({ length: NR }, (_, i) => off(chordAt(i) - cut[2 * i + 1]) + w[2 * i + 1]);
    const t0s = [], dts = [];
    let g = 0;
    for (let i = 0; i <= NR; i++) {
      const mu = SV_LP_EPS + w[2 * i] + Math.max(i > 0 ? dev[i - 1] : 0, i < NR ? dev[i] : 0), r = r1 * Math.exp(i * dl), th0 = cut[2 * i];
      t0s.push(th0 + mu); dts.push((2 * Math.PI - 2 * mu) / NT);
      // (the wedge's image: from the cut's side, a hair past it, to the margin, on either side)
      for (const sg of [1, -1]) {
        const p = at(r, th0 + sg * Math.min(SV_LP_EPS, mu / 4)), q = at(r, th0 + sg * mu);
        if (p && q) g = Math.max(g, gap(p, q) * s);
      }
    }
    return { t0s, dts, gap: g };
  }
  // an apex grid's skip flags (its mesh r): its rings that start past its disc (no corner within rA of c). Kept per
  // mesh (r.apexSkip)
  function svApexSkip(r) {
    if (!GLR.createSkip) return null;
    if (r.apexSkip) return r.apexSkip;
    const L = r.lp, { NR, NT } = L, dl = Math.log(L.r2 / L.r1) / NR, flags = new Float32Array(2 * NR * NT);
    for (let i = 0; i < NR; i++) if (L.r1 * Math.exp(i * dl) >= L.apex) flags.fill(1, 2 * i * NT, 2 * (i + 1) * NT);
    return (r.apexSkip = GLR.createSkip(r.meshRes, flags));
  }
