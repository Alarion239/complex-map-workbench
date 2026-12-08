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
  const SV_APEX_R = 3, SV_APEX_NEAR = 0.4, SV_APEX_OWN = { side: 1, r: 1e30, inset: [1e30, 1e30] };
  // the apex grids among a frame's preimage grids pres: their L (svPreLp's, with apex: rA)
  const svApexOf = (pres) => (pres || []).filter((x) => x.lp && x.lp.apex).map((x) => x.lp);
  // whether the point (x, y) lies within rA of an apex grid's c (aps: svApexOf's)
  const svApexIn = (aps, x, y) => aps.some((L) => Math.hypot(x - L.c[0], y - L.c[1]) < L.apex);
  // (aps' part of a skip key)
  const svApexKey = (aps) => aps.map((L) => [L.c[0], L.c[1], L.apex].join(',')).join(';');
  // the apex grids' boxes of a frame's map f at view v in a pw x ph pane, window w, singular points sing (svPreLpSing's):
  // each {x0, x1, y0, y1, lp} as svPreBoxes' log-polar boxes; a generator that pauses every 64 evaluations of the map
  function* svPreApex(f, v, pw, ph, sing, w) {
    const h = Math.max(w.x1 - w.x0, w.y1 - w.y0) / 80, cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, per = sing.per;
    const pts = (sing || []).filter((p) => p && CX.isFin(p)).map((p) => svPerNear(p, per, cx, cy));
    const inner = pts.filter((p) => p.re > w.x0 && p.re < w.x1 && p.im > w.y0 && p.im < w.y1)
      .sort((a, b) => Math.hypot(a.re - cx, a.im - cy) - Math.hypot(b.re - cx, b.im - cy));
    const out = [];
    for (const c of inner) {
      if (out.length >= SV_PRE_MAX) break;
      if (out.some((o) => Math.hypot(o.lp.c[0] - c.re, o.lp.c[1] - c.im) < h) || !f(c.re, c.im)) continue;
      // (the nearest other singular point: each one's copy nearest c)
      let d = Infinity;
      for (const p0 of sing) {
        if (!p0 || !CX.isFin(p0)) continue;
        const p = svPerNear(p0, per, c.re, c.im), e = Math.hypot(p.re - c.re, p.im - c.im);
        if (e > 1e-9 * (1 + CX.abs(c))) d = Math.min(d, e);
      }
      const rA = Math.min(SV_APEX_R * h, SV_APEX_NEAR * d);
      if (!(rA > 0) || !svPreCoarse([c.re, c.im], f, v.s, 0)) continue;
      const b = { x0: c.re - rA, x1: c.re + rA, y0: c.im - rA, y1: c.im + rA };
      const lp = yield* svPreLp(b, f, v, pw, ph, [c]);
      if (lp) out.push(Object.assign(b, { lp: Object.assign(lp, { apex: rA }) }));
    }
    return out;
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
