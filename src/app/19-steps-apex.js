  // ---------------- the apex grids (a part of the steps view: svPreBoxes makes them, svCarryRegions draws them) ----------------
  // A branch point c of the frame's map inside clipWin where the map has a value (a root's, an algebraic map's critical
  // point: not a pole or a logarithm's point, which the polar ring holds) is the tip of a cut. The whole plane's cells
  // there are h across (clipWin's larger side / 80, svPolarShare's), and the one that holds c straddles the cut's
  // start, which its fix-up cannot split at c itself: it takes one branch whole, a notch at the tip and slivers along
  // the cut's first pixels (z^2, Joukowski and √ at x44, u 2.7: √'s branch points z^4 = -1, #3219). Where that cell
  // lands SV_PRE_PX or more across in the view (svPreCoarse), the disc of radius rA = SV_APEX_R h about c (at most
  // SV_APEX_NEAR of the distance from each of the twentieth's points to the map's nearest other singular point, one
  // radius for them all) is drawn by a log-polar grid about c
  // instead (svPreLp over the box of half-side rA about c: its seam on the cut, its rings in to c), at most SV_PRE_MAX
  // of them, the nearest clipWin's centre first:
  // - the grid's rings end at rA, its outer ring's chords inside the disc;
  // - the whole plane's mesh leaves out its triangles wholly within (1 - SV_APEX_FIT) rA of the twentieth's c
  //   (svApexIn, in svPolarSkip and svPreLpAll), and the polar ring its cells wholly within it (svPolarOwnSkip). Their
  //   triangles that reach past it are drawn in front of the grid at full opacity (the grid behind the whole plane's
  //   mesh, as the preimage grids are, and in front of the ring), so no point of the disc is left out, and none past it
  //   is the grid's: past the disc its rings would cross the cut where it bends away from the seam's ray, and where the
  //   whole plane's mesh draws nothing they would show. Below full opacity the layers hold each sheet once: every
  //   fragment of the grid is its own, and those within rA of the frame's centre of the whole plane's mesh are copies
  //   and of the ring's sent behind (svApexShare, keyUniforms' discs), dropped where the grid's layer holds the same
  //   point and that sheet's layer where the grid leaves it out (between its outer ring's chords and the circle, and in
  //   the wedge about the cut). One whose key lies within OWN_DUP of another sheet's layer before is dropped all the
  //   same, as the whole plane's copies are under a ring; a grid's own fragment is never dropped, so the sheets the
  //   grid draws are all kept wherever it alone draws
  const SV_APEX_R = 3, SV_APEX_NEAR = 0.5, SV_APEX_FIT = 0.25;
  const SV_APEX_PX = 8, SV_APEX_CELLS = 4096, SV_APEX_FRAME = 4096, SV_APEX_RATE_N = 128, SV_APEX_RING_N = 48, SV_APEX_RINGS = 256, SV_APEX_DL_MIN = 0.005;
  const SV_APEX_BISECT = 24, SV_APEX_SPLIT = 2, SV_APEX_GAP = 0.5, SV_APEX_DRIFT_N = 6;
  // the apex grids among a frame's preimage grids pres: their L (svPreLp's, with apex: rA)
  const svApexOf = (pres) => (pres || []).filter((x) => x.lp && x.lp.apex).map((x) => x.lp);
  // an apex grid's centre this frame (svApexFit's cc), else its own
  const svApexC = (L) => L.cc || L.c;
  // whether the point (x, y) lies within (1 - SV_APEX_FIT) rA of an apex grid's twentieth's centre c (aps: svApexOf's),
  // so within rA of its centre on every frame of the twentieth (svApexFit moves it at most SV_APEX_FIT rA): the meshes'
  // skip flags it decides are made once a twentieth
  const svApexIn = (aps, x, y) => aps.some((L) => (x - L.c[0]) ** 2 + (y - L.c[1]) ** 2 < ((1 - SV_APEX_FIT) * L.apex) ** 2);
  // a mesh's share in the layers (keyUniforms' own) under the apex grids aps (svApexOf's): side 1 the whole plane's
  // mesh's, -1 the ring's, over the ring's share (null: none, the whole plane's alone, or none for the ring): each
  // grid's disc left out, where the whole plane's fragments are copies and the ring's are sent behind (a twentieth's
  // grids share their radius, svPreApex's)
  const SV_APEX_WHOLE = { r: 1e30, inset: [-1e30, -1e30] };
  function svApexShare(share, aps, side) {
    if (!share && !(aps.length && side > 0)) return null;
    const discs = aps.length ? { r: Math.max(...aps.map((L) => L.apex)), cs: aps.map((L) => ({ re: svApexC(L)[0], im: svApexC(L)[1] })) } : null;
    return Object.assign({ side }, share || SV_APEX_WHOLE, discs ? { discs } : {});
  }
  // (aps' part of a skip key)
  const svApexKey = (aps) => aps.map((L) => [...L.c, L.apex].join(',')).join(';');
  // The singular points about clipWin of glide map H_t o F_{b-1} read on plane src (step b standing for its homotopy at
  // t, as invHomPer's plan), which H_t moves with t where it zooms a step in (arcsin(tz)/t's at 1/t; a root's, a
  // power's and a logarithm's stay put): Inverse.singular's, of that plan: {br: the branch points, all: those and the
  // poles and the points the map has no value at}. Kept per (src, b, t, chain, clipWin), as a glide's frames and the
  // idle job ask for each t a few times
  const svApexSings = new Map(), SV_APEX_SINGS = 256;
  function svApexSing(b, t, src) {
    const w = clipWin, ck = [src, b, t, chainSig[nSteps()], w.x0, w.x1, w.y0, w.y1].join('|');
    if (svApexSings.has(ck)) return svApexSings.get(ck);
    let out = { br: [], all: [] };
    try {
      const base = invHomBase(src, b), bs = base.steps && invHomSkeleton(src, b), hk = bs && Inverse.homOps(bs[b - 1], t);
      if (hk && hk.ok) {
        const bh = bs.slice();
        bh[b - 1] = Inverse.homBuilt(bs[b - 1], hk);
        const e = Inverse.singular(Inverse.planChain(base.steps, bh, src, b), w, ['undef', 'branch', 'pole']);
        out = { br: e.filter((q) => q.kind === 'branch').map((q) => q.z), all: e.map((q) => q.z) };
      }
    } catch (e) { out = { br: [], all: [] }; }
    if (svApexSings.size >= SV_APEX_SINGS) svApexSings.clear();
    svApexSings.set(ck, out);
    return out;
  }
  // The frame's preimage grids pres with each apex grid centred on the frame's own branch point: the one of sing
  // (svApexSing's branch points, at the frame's t) nearest its c, within SV_APEX_FIT of its radius (one alone, as no
  // other lies within twice its radius): its centre this frame, cc, and its mesh's origin moved there (its points are
  // relative to it, so the grid moves whole, built for the glide's twentieth). One with no such point is left out of
  // the frame, and below full opacity those past the discs the frame's sheet key k leaves room for in the layers'
  // shares (GLR.KEY_DISC_ROOM: svApexShare's)
  function svApexFit(pres, sing, k) {
    let room = svOpacity() < 1 ? GLR.KEY_DISC_ROOM[Math.min(GLR.KEY_DISC_ROOM.length - 1, (k && k.sing || []).length)] : Infinity;
    const kept = pres.filter((x) => {
      const L = x.lp;
      if (!L || !L.apex) return true;
      if (room <= 0) { const ps = globalThis.__svPathStats; if (ps) ps.apexRoom = (ps.apexRoom || 0) + 1; return false; }
      let best = null, bd = SV_APEX_FIT * L.apex;
      for (const p of sing) {
        const d = Math.hypot(p.re - L.c[0], p.im - L.c[1]);
        if (d <= bd) { bd = d; best = p; }
      }
      const r = gpu.get(x.id);
      L.cc = best ? [best.re, best.im] : null;
      if (best && r && r.meshRes) r.meshRes.org = L.cc.slice();
      // (a grid left out of the frame: counted where a measurement sets __svPathStats)
      const ps = best ? null : globalThis.__svPathStats;
      if (ps) ps.apexDrop = (ps.apexDrop || 0) + 1;
      if (best) room--;
      return !!best;
    });
    svPreLpLast = svPreLpCount(kept, svPreLpLast.map);
    return kept;
  }
  // the apex grids' boxes of glide g's twentieth q read on plane src at view v in a pw x ph pane, window w: each {x0,
  // x1, y0, y1, lp} as svPreBoxes' log-polar boxes, about the branch points of its map at that t (svApexSing's) nearest
  // the window's centre. Each grid's inner radius is the least of its own twentieth's and the two beside it, as each
  // lands its hole under a pixel across (svLpWalk, svPreLp's inner walk), and its seam's margins take in how far the
  // cut turns between them about their own branch points (svApexDrift): a frame between twentieths moves the grid to
  // its own point (svApexFit) and its cut lies between theirs. A generator that pauses every 64 evaluations of the map
  function* svPreApex(g, q, v, pw, ph, src, w) {
    const f = svPreMap(g, q, src), sg = svApexSing(g.b, svPreT(q), src), h = Math.max(w.x1 - w.x0, w.y1 - w.y0) / 80, cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
    // (the twentieths beside q, each its map and its branch points)
    const nb = [q - 1, q + 1].filter((n) => n >= 0 && n <= SV_RING_Q).map((n) => ({ f: svPreMap(g, n, src), br: svApexSing(g.b, svPreT(n), src).br }));
    const inner = sg.br.filter((p) => CX.isFin(p) && p.re > w.x0 && p.re < w.x1 && p.im > w.y0 && p.im < w.y1)
      .sort((a, b) => Math.hypot(a.re - cx, a.im - cy) - Math.hypot(b.re - cx, b.im - cy));
    // (the points taken, at most SV_PRE_MAX, none within h of one before, each with an image and a coarse cell; their
    // radius the least of theirs, each its share of the distance to the map's nearest other singular point)
    const cs = [];
    let rA = SV_APEX_R * h;
    for (const c of inner) {
      if (cs.length >= SV_PRE_MAX) break;
      if (cs.some((o) => Math.hypot(o.re - c.re, o.im - c.im) < h) || !f(c.re, c.im) || !svPreCoarse([c.re, c.im], f, v.s, 0)) continue;
      let d = Infinity;
      for (const p of sg.all) { const e = Math.hypot(p.re - c.re, p.im - c.im); if (CX.isFin(p) && e > 1e-9 * (1 + CX.abs(c))) d = Math.min(d, e); }
      cs.push(c); rA = Math.min(rA, SV_APEX_NEAR * d);
    }
    const out = [];
    if (!(rA > 0)) return out;
    // (each grid's cells: at most SV_APEX_CELLS, and the twentieth's grids SV_APEX_FRAME between them)
    const B = Math.min(SV_APEX_CELLS, Math.floor(SV_APEX_FRAME / cs.length));
    for (const c of cs) {
      const b = { x0: c.re - rA, x1: c.re + rA, y0: c.im - rA, y1: c.im + rA };
      const lp = yield* svPreLp(b, f, v, pw, ph, [c]);
      if (!lp) continue;
      // (each twentieth beside q about its own branch point nearest c, within SV_APEX_FIT of the radius as svApexFit
      // matches a frame's: its inner radius and its cut's turn from q's)
      const nbc = [];
      for (const o of nb) {
        let best = null, bd = SV_APEX_FIT * rA;
        for (const p of o.br) { const e = Math.hypot(p.re - c.re, p.im - c.im); if (e <= bd) { bd = e; best = p; } }
        if (best) nbc.push({ f: o.f, c: best });
      }
      for (const o of nbc) { const wk = yield* svLpWalk(o.f, o.c, 2 * lp.r1, v.s); if (wk) lp.r1 = Math.min(lp.r1, wk.r); }
      const drift = yield* svApexDrift(f, c, nbc, lp.r1, rA, lp.seam);
      // (its columns: the whole turn from a seam on each ring, svApexSeams, in steps of angle that the map lands
      // SV_APEX_PX long at its largest rate on the disc's edge, svApexRate, where a root's cells land widest (its rate
      // times r grows as the square root of r); its rings: from the disc's edge in to the inner radius, each a step of
      // log r that the map lands SV_APEX_PX long at that circle's largest rate, at most an octave (svApexRings), so the
      // rings near c, whose cells land far under a pixel, are few; at most B cells, both steps grown alike past it, and
      // its columns fewer where the rings doubled for the seam (below) take it past B. A cell SV_APEX_PX across bends its edges' images about a third of a pixel off their chords at most)
      const R = yield* svApexRate(f, c, rA, SV_APEX_RATE_N);
      if (!(R > 0)) continue;
      let k = 1, radii = null, NT = 0;
      for (let m = 0; m < 4; m++) {
        NT = Math.max(SV_LP_MIN, Math.ceil(2 * Math.PI * v.s * R / (k * SV_APEX_PX)));
        radii = yield* svApexRings(f, c, lp.r1, rA, v.s, k * SV_APEX_PX);
        if (NT * (radii.length - 1) <= B) break;
        k *= Math.sqrt(NT * (radii.length - 1) / B);
      }
      const dt = (2 * Math.PI - 2 * SV_LP_EPS) / NT;
      // (the rings doubled while the wedge about the cut is SV_APEX_GAP px or more wide, at most SV_APEX_SPLIT times;
      // still as wide, as where the cut turns by more than the margins can hold between twentieths, the point has no
      // grid: counted where a measurement sets __svPathStats)
      let seams = null;
      for (let m = 0; m <= SV_APEX_SPLIT; m++) {
        seams = yield* svApexSeams(f, c, radii, NT, lp.seam, dt, v.s, drift);
        if (seams.gap < SV_APEX_GAP) break;
        radii = radii.flatMap((r, i) => (i ? [Math.sqrt(radii[i - 1] * r), r] : [r]));
      }
      if (seams.gap < SV_APEX_GAP && NT * (radii.length - 1) > B) {
        NT = Math.max(SV_LP_MIN, Math.floor(B / (radii.length - 1)));
        seams = yield* svApexSeams(f, c, radii, NT, lp.seam, (2 * Math.PI - 2 * SV_LP_EPS) / NT, v.s, drift);
      }
      if (!(seams.gap < SV_APEX_GAP)) { const ps = globalThis.__svPathStats; if (ps) ps.apexWide = (ps.apexWide || 0) + 1; continue; }
      const NR = radii.length - 1, t0 = seams.t0s[0];
      const L = Object.assign(lp, { apex: rA, h, drift, r1: radii[0], r2: radii[NR], radii, NR, NT, t0, t1: t0 + NT * seams.dts[0] });
      Object.assign(L, { seams: seams.t0s, dts: seams.dts, gap: seams.gap });
      out.push(Object.assign(b, { lp: L }));
    }
    return out;
  }
  // the map's largest rate on the circle of radius r about c, per unit of log r (a conformal map's steps outward and
  // anticlockwise alike): its anticlockwise step over n angles, each over its angle, but where the step jumps
  // (SV_LP_JUMP times its outward one: the cut). A generator that pauses every 64 evaluations of the map
  function* svApexRate(f, c, r, n) {
    const at = (rr, a) => f(c.re + rr * Math.cos(a), c.im + rr * Math.sin(a)), gap = (p, q) => CX.abs(CX.sub(p, q)), d = 1e-3;
    let R = 0;
    for (let k = 0; k < n; k++) {
      const a = 2 * Math.PI * (k + 0.5) / n, p = at(r, a), q = at(r, a + d), o = at(r * Math.exp(d), a);
      if (p && q && o && gap(p, q) <= SV_LP_JUMP * gap(p, o)) R = Math.max(R, gap(p, q) / d, gap(p, o) / d);
      if (k % 21 === 20) yield;
    }
    return R;
  }
  // the radii of an apex grid's rings about c, from r1 out to at least rA: from rA in, each the one before over e^dl,
  // dl the step of log r that the map f lands px long at scale s at that circle's largest rate (svApexRate, over
  // SV_APEX_RING_N angles), at least SV_APEX_DL_MIN and at most an octave, to r1. A generator that pauses as svApexRate
  function* svApexRings(f, c, r1, rA, s, px) {
    const out = [rA];
    for (let r = rA; r > r1 && out.length < SV_APEX_RINGS;) {
      const R = yield* svApexRate(f, c, r, SV_APEX_RING_N);
      r = Math.max(r1, r * Math.exp(-Math.min(Math.LN2, Math.max(SV_APEX_DL_MIN, R > 0 ? px / (s * R) : Math.LN2))));
      out.push(r);
    }
    return out.reverse();
  }
  // the cut from c on the circle of radius r: the jump between two points SV_LP_JUMP times the map's step beside it,
  // bisected SV_APEX_BISECT times within a step dt either way of the angle th: [its angle, the bisection's width], or
  // null (no cut found there). Its evaluations, SV_APEX_BISECT + 3
  function svApexCut(f, c, r, th, dt) {
    const at = (a) => f(c.re + r * Math.cos(a), c.im + r * Math.sin(a)), gap = (p, q) => CX.abs(CX.sub(p, q));
    let a = th - dt, e = th + dt, fa = at(a), fe = at(e);
    const fb = at(th - 2 * dt), fb2 = fa;
    if (!(fa && fe && fb)) return null;
    for (let m = 0; m < SV_APEX_BISECT; m++) {
      const mid = (a + e) / 2, fm = at(mid);
      if (!fm) break;
      if (gap(fm, fa) <= gap(fm, fe)) { a = mid; fa = fm; } else { e = mid; fe = fm; }
    }
    // (a jump: the two sides SV_LP_JUMP times as far apart, over their angle, as the step beside them over its)
    return gap(fa, fe) / (e - a) > SV_LP_JUMP * gap(fb, fb2) / dt ? [(a + e) / 2, e - a] : null;
  }
  // the angle's difference from a to b, in (-pi, pi]
  const svTurn = (a, b) => ((b - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
  // how far the cut from c (map f) turns at the twentieths beside it, each about its own branch point (nbc: {f, c}):
  // the most its angle differs from c's on SV_APEX_DRIFT_N circles from r1 to rA, log-spaced, each found from the ray
  // seam0. A generator that pauses after each circle
  function* svApexDrift(f, c, nbc, r1, rA, seam0) {
    let drift = 0;
    for (let k = 0; k < SV_APEX_DRIFT_N; k++) {
      const r = r1 * Math.pow(rA / r1, (k + 0.5) / SV_APEX_DRIFT_N), dt = 0.25, own = svApexCut(f, c, r, seam0, dt);
      if (own) for (const o of nbc) { const x = svApexCut(o.f, o.c, r, own[0], dt); if (x) drift = Math.max(drift, Math.abs(svTurn(own[0], x[0]))); }
      yield;
    }
    return drift;
  }
  // the seam of an apex grid about c (its rings at radii, NR + 1 of them; NT columns), the cut from c as it bends away
  // from the ray of svPreLp's seam0 (through the steps before the root, z^2 and Joukowski's): the cut's angle on each
  // ring and halfway between rings, each from the one before (svApexCut; else the angle before kept). Each ring's first
  // column starts its margin past the cut and its last ends its margin short of it: the most the cut lies off the
  // straight edge to the next ring or from the one before, halfway, the bisection's width and drift (how far the cut
  // turns by the twentieths beside, svApexDrift), so no cell reaches across the cut, and the wedge about it that no
  // cell draws is the margin's image wide (gap, in view px at scale s: sub-pixel where the rings are fine enough). ->
  // {t0s, dts, gap}: each ring's first angle and column step. A generator that pauses every 64 evaluations of the map
  function* svApexSeams(f, c, radii, NT, seam0, dt, s, drift = 0) {
    const at = (r, a) => f(c.re + r * Math.cos(a), c.im + r * Math.sin(a)), gap = (p, q) => CX.abs(CX.sub(p, q));
    const NR = radii.length - 1, rk = (k) => (k % 2 ? Math.sqrt(radii[(k - 1) / 2] * radii[(k + 1) / 2]) : radii[k / 2]), cut = [], w = [];
    let th = seam0, n = 0;
    for (let k = 0; k <= 2 * NR; k++) {
      const x = svApexCut(f, c, rk(k), th, dt);
      if (x) th = x[0];
      cut.push(th); w.push(x ? x[1] : 0);
      n += SV_APEX_BISECT + 3;
      if (n >= 64) { n = 0; yield; }
    }
    // (halfway between rings i and i + 1, the straight edge's angle: the point of the chord between the cut's points on
    // the two rings at that radius)
    const chordAt = (i) => {
      const ra = radii[i], rb = radii[i + 1], rm = rk(2 * i + 1), A = [ra * Math.cos(cut[2 * i]), ra * Math.sin(cut[2 * i])], B = [rb * Math.cos(cut[2 * i + 2]), rb * Math.sin(cut[2 * i + 2])];
      const D = [B[0] - A[0], B[1] - A[1]], qa = D[0] * D[0] + D[1] * D[1], qb = 2 * (A[0] * D[0] + A[1] * D[1]), qc = ra * ra - rm * rm;
      const l = (-qb + Math.sqrt(Math.max(0, qb * qb - 4 * qa * qc))) / (2 * qa), P = [A[0] + l * D[0], A[1] + l * D[1]];
      return Math.atan2(P[1], P[0]);
    };
    const dev = Array.from({ length: NR }, (_, i) => Math.abs(svTurn(cut[2 * i + 1], chordAt(i))) + w[2 * i + 1]);
    const t0s = [], dts = [];
    let g = 0;
    for (let i = 0; i <= NR; i++) {
      const mu = SV_LP_EPS + drift + w[2 * i] + Math.max(i > 0 ? dev[i - 1] : 0, i < NR ? dev[i] : 0), r = radii[i], th0 = cut[2 * i];
      t0s.push(th0 + mu); dts.push((2 * Math.PI - 2 * mu) / NT);
      // (the wedge's image: from the cut's side, a hair past it, to the margin, on either side)
      for (const sg of [1, -1]) {
        const p = at(r, th0 + sg * Math.min(SV_LP_EPS, mu / 4)), q = at(r, th0 + sg * mu);
        if (p && q) g = Math.max(g, gap(p, q) * s);
      }
    }
    return { t0s, dts, gap: g };
  }
