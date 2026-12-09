  // ---------------- the log-polar preimage grids (a part of the steps view: svPreBoxes makes them, svCarryRegions draws them) ----------------
  // A preimage box (svPreBoxes) beside a singular point c of the frame's map (a point of its sheet key: a logarithm's or a
  // root's branch point, a pole) holds points the map stretches unevenly: beside a logarithm's branch point the map is about
  // a multiple of log(z - c), so a uniform cell near c lands many of the view's pixels across while one farther out lands a
  // few (log, u 0.4, x20 about -1: the box's cells near z = 0.03 about 60 px across, #2958), and a box about c crosses the
  // cut from c, its cells across it taking one branch whole. Such a box is meshed log-polar about c instead, as the polar
  // ring is (svPolarGPU): cells uniform in log r and in angle, the map's picture of each about as round as on the plane:
  // - the map sampled on a log-polar grid about c (SV_LP_NT angles a turn, SV_LP_PER rings an octave, from the box's
  //   nearest point to c, at least SV_LP_OCT octaves below its diagonal, out to its farthest corner), at the samples
  //   inside the box alone;
  // - its seam: a cut from c, where an anticlockwise step between samples lands SV_LP_JUMP times as far as the outward
  //   step there or more (a conformal map stretches both alike), at the column boundary most samples find, its angle
  //   bisected (SV_LP_BISECT halvings) on a ring that finds it; with none, the middle of the widest run of angles with
  //   no sample in the view (the ray at angle pi when there is none). No cell straddles it;
  // - its rings: from the box's nearest point to c out past its farthest corner (the box and c alone), and for a box
  //   about c on in to c (an octave a ring, at most SV_LP_IN) to a ring the map lands within a pixel, the disc inside it
  //   held by the grid (a ring the map has no image for on the way leaves the box its uniform mesh); its angles: those
  //   of the samples that land in the view (a quarter wider each way), a sample's step wider each way, within the turn
  //   from the seam, a hair inside it (SV_LP_EPS);
  // - its cells from the zoom: a step of log r and of angle that the map lands SV_LP_PX of the view's pixels long, at the
  //   SV_LP_Q quantile of the samples' rates (the lesser of the outward and the anticlockwise step's, over the step), at
  //   most SV_LP_CELLS cells (both steps grown alike past it; a frame's SV_PRE_MAX boxes SV_PRE_MAX times that
  //   together, each cell the map evaluated on the move, as a steep map's grids reach it at any zoom: Γ's), at least
  //   SV_LP_MIN a side.
  // The grid is built by the idle job as the box's uniform mesh is (svPreAhead), relative to c (meshInstances' origin),
  // so float32 keeps its points near c, and drawn as the uniform grids are: behind the whole plane's mesh, its cells
  // wholly inside clipWin left out, and below full opacity those within the key window's band (svPreLpSkip). Its cells
  // are the map's own: no tiling fix-up
  const SV_LP_NT = 128, SV_LP_PER = 8, SV_LP_OCT = 12, SV_LP_PX = 3, SV_LP_Q = 0.95, SV_LP_CELLS = 16384, SV_LP_MIN = 8, SV_LP_EPS = 1e-6, SV_LP_JUMP = 8, SV_LP_BISECT = 24, SV_LP_IN = 24;
  // the distance from the point p to the box b (0 inside it)
  const svLpDist = (p, b) => Math.hypot(Math.max(b.x0 - p.re, 0, p.re - b.x1), Math.max(b.y0 - p.im, 0, p.im - b.y1));
  // the copy of the point p0 nearest (x, y) modulo the period per (p0 itself with none): the sheet key holds one point
  // of each class
  const svPerNear = (p0, per, x, y) => {
    const n = per ? Math.round(((x - p0.re) * per.re + (y - p0.im) * per.im) / (per.re * per.re + per.im * per.im)) : 0;
    return n ? C(p0.re + n * per.re, p0.im + n * per.im) : p0;
  };
  // the accumulation points in the window win of plane b's map read on plane src (none where it cannot be planned)
  const svKeyAcc = (b, src, win) => { const plan = invPlan(src, b); try { return plan && plan.ok ? Inverse.accumulation(plan, win) : []; } catch (e) { return []; } };
  // the singular points of plane b's glide map at t from source plane src that the grids are meshed about, all on plane
  // src: its sheet key's, the accumulation points in its window, each step's branch points and poles pulled back through
  // the steps before it (Inverse.singular: a later step's own lie in its input plane), and, once plane b's pole tracks
  // are whole (svPoleLast), their poles at t.
  // Unlike svSheetKeyAt it starts no step of the tracks and no seed search: the idle job's slices stay its own
  function svPreLpSing(b, t, src) {
    const k = src ? svSrcKey(svSheetKey(b, src), b) : svSheetKey(b), out = (k.sing || []).slice();
    if (!(t > 0 && t < 1)) return Object.assign(out, { per: k.per || null });
    out.per = invHomPer(src, b, t);
    out.push(...svKeyAcc(b, src, k.win));
    try { for (const q of Inverse.singular(invPlan(src, b), k.win, ['branch', 'pole'])) out.push(q.z); } catch (e) { /* none pulled back */ }
    const L = src ? null : svPoleLast.get(b);
    if (L && L.sig === chainSig[b]) out.push(...svTracksAt(L.tr, t));
    return out;
  }
  // the inner walk about c: from r in by halves, at most SV_LP_IN of them, to a circle whose SV_LP_NT samples the map f
  // lands within a pixel of each other at scale s: {r, inner}, r the last circle walked and inner whether its samples
  // landed so; null where a sample has no image. A generator that pauses after each circle
  function* svLpWalk(f, c, r, s) {
    let r1 = r, inner = false;
    for (let m = 1; m <= SV_LP_IN && !inner; m++) {
      const rr = r * Math.pow(2, -m), q = [];
      for (let j = 0; j < SV_LP_NT; j++) { const a = -Math.PI + (j + 0.5) * 2 * Math.PI / SV_LP_NT; q.push(f(c.re + rr * Math.cos(a), c.im + rr * Math.sin(a))); }
      if (q.some((p) => !p)) return null;
      r1 = rr;
      inner = Math.hypot(Math.max(...q.map((p) => p.re)) - Math.min(...q.map((p) => p.re)), Math.max(...q.map((p) => p.im)) - Math.min(...q.map((p) => p.im))) * s < 1;
      yield;
    }
    return { r: r1, inner };
  }
  // box b's log-polar grid, its map f (source point -> image, or null) at view v in a pw x ph pane, about the point of
  // sing nearest the box within its diagonal: {c, r1, r2, t0, t1, NR, NT}, or null (no such point, or no sample lands
  // in the view): a generator that pauses every 64 evaluations of the map
  function* svPreLp(b, f, v, pw, ph, sing) {
    const D = Math.hypot(b.x1 - b.x0, b.y1 - b.y0);
    // (each point's copy nearest the box modulo the map's period, sing.per: svPerNear)
    const per = sing && sing.per, bx = (b.x0 + b.x1) / 2, by = (b.y0 + b.y1) / 2;
    let c = null;
    for (const p0 of sing || []) {
      if (!p0 || !CX.isFin(p0)) continue;
      const p = svPerNear(p0, per, bx, by);
      if (svLpDist(p, b) < D && (!c || svLpDist(p, b) < svLpDist(c, b))) c = p;
    }
    if (!c) return null;
    const far = Math.max(...[b.x0, b.x1].flatMap((x) => [b.y0, b.y1].map((y) => Math.hypot(x - c.re, y - c.im))));
    const lo = Math.max(svLpDist(c, b), D * Math.pow(2, -SV_LP_OCT)), dl = Math.LN2 / SV_LP_PER, NJ = SV_LP_NT, dt = 2 * Math.PI / NJ;
    const NI = Math.max(1, Math.ceil(Math.log(far / lo) / dl));
    // (column j's angle; the point at radius r and angle a about c, and its image; two images' distance)
    const ang = (j) => -Math.PI + (j + 0.5) * dt, pt = (r, a) => C(c.re + r * Math.cos(a), c.im + r * Math.sin(a)), at = (r, a) => { const z = pt(r, a); return f(z.re, z.im); };
    const gap = (p, q) => CX.abs(CX.sub(p, q));
    // (the samples: ring i, column j at angle -pi + (j + 1/2) dt, so none lies on the seam's ray; W their images (null:
    // outside the box, or none), hit: in the view a quarter wider)
    const W = new Array((NI + 1) * NJ).fill(null), hit = new Uint8Array(W.length), col = new Uint8Array(NJ);
    for (let i = 0, n = 0; i <= NI; i++) {
      for (let j = 0; j < NJ; j++) {
        const z = pt(lo * Math.exp(i * dl), ang(j)), k = i * NJ + j;
        if (z.re < b.x0 || z.re > b.x1 || z.im < b.y0 || z.im > b.y1) continue;
        const p = W[k] = f(z.re, z.im);
        if (svPreIn(p, v, pw, ph)) hit[k] = col[j] = 1;
        if (++n % 64 === 0) yield;
      }
    }
    // (at each hit the map's rate: the lesser of its steps outward (inward on the last ring)
    // and anticlockwise, each over its step, a conformal map stretching both alike. A cut from c: an anticlockwise step
    // SV_LP_JUMP times the outward one or more, at any sample, its column boundary voted for, with the first ring seen)
    let hits = 0;
    const rate = [], votes = new Uint16Array(NJ), ringOf = new Int32Array(NJ).fill(-1);
    for (let k = 0; k < W.length; k++) {
      const p = W[k];
      if (!p) continue;
      const i = Math.floor(k / NJ), j = k % NJ, po = i < NI ? W[k + NJ] : W[k - NJ], pa = W[i * NJ + (j + 1) % NJ];
      const ro = po ? gap(po, p) / dl : Infinity, ra = pa ? gap(pa, p) / dt : Infinity, m = Math.min(ro, ra);
      if (ra < Infinity && ra > SV_LP_JUMP * ro) { const J = (j + 1) % NJ; votes[J]++; if (ringOf[J] < 0) ringOf[J] = i; }
      if (!hit[k]) continue;
      hits++;
      if (m < Infinity) rate.push(m);
    }
    if (!hits) return null;
    // (the seam: the cut most voted for, its angle bisected between the two samples beside it on the first ring that
    // voted for it; none: the middle of the widest run of columns with no hit, the ray at angle pi when every column
    // has one)
    let J = -1, seam = Math.PI;
    for (let j = 0, best = 0; j < NJ; j++) if (votes[j] > best) { best = votes[j]; J = j; }
    if (J < 0) {
      for (let j = 0, best = 0; j < NJ; j++) {
        if (col[j] || !col[(j + NJ - 1) % NJ]) continue;
        let n = 0;
        while (n < NJ && !col[(j + n) % NJ]) n++;
        if (n > best) { best = n; seam = -Math.PI + (j + n / 2) * dt; }
      }
    }
    if (J >= 0) {
      const i = ringOf[J], r = lo * Math.exp(i * dl);
      let a = ang(J - 1), e = a + dt, fa = W[i * NJ + (J + NJ - 1) % NJ], fe = W[i * NJ + J];
      for (let n = 0; n < SV_LP_BISECT; n++) {
        const m = (a + e) / 2, fm = at(r, m);
        if (!fm) break;
        if (gap(fm, fa) <= gap(fm, fe)) { a = m; fa = fm; } else { e = m; fe = fm; }
      }
      seam = (a + e) / 2;
      yield;
    }
    // (the sector: the hits' angles past the seam, a sample's step wider each way, within the turn from it)
    let p0 = Infinity, p1 = -Infinity;
    for (let k = 0; k < W.length; k++) {
      if (!hit[k]) continue;
      const ph0 = (((ang(k % NJ) - seam) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      p0 = Math.min(p0, ph0); p1 = Math.max(p1, ph0);
    }
    const t0 = seam + Math.max(SV_LP_EPS, p0 - dt), t1 = seam + Math.min(2 * Math.PI - SV_LP_EPS, p1 + dt);
    let r1 = lo, inner = false;
    const r2 = lo * Math.exp(NI * dl);
    // (its rings from the box's nearest point to past its farthest corner; a box about c goes on in to c, an octave a ring
    // (at most SV_LP_IN), to a ring whose samples land within a pixel of each other, the disc inside it the map's
    // picture of about a point, and so held by the grid (inner); a walk that ends at SV_LP_IN short of it leaves the disc
    // inside r1 to the whole plane's mesh, whose triangles there svPreLpAll keeps (svLpHolds holds no part inside r1
    // without inner); a ring with a sample the map has no image for, which the map and the box alone decide, leaves the
    // box its uniform mesh)
    if (svLpDist(c, b) === 0) {
      const wk = yield* svLpWalk(f, c, lo, v.s);
      if (!wk) return null;
      ({ r: r1, inner } = wk);
    }
    // (the steps from the zoom: the rates' SV_LP_Q quantile)
    rate.sort((x, y) => x - y);
    const R = rate.length ? rate[Math.min(rate.length - 1, Math.floor(SV_LP_Q * rate.length))] : 0;
    if (!(R > 0)) return null;
    let NR = Math.ceil(Math.log(r2 / r1) * v.s * R / SV_LP_PX), NT = Math.ceil((t1 - t0) * v.s * R / SV_LP_PX);
    if (NR * NT > SV_LP_CELLS) { const g = Math.sqrt(NR * NT / SV_LP_CELLS); NR = Math.floor(NR / g); NT = Math.floor(NT / g); }
    NR = Math.max(SV_LP_MIN, NR); NT = Math.max(SV_LP_MIN, NT);
    return { c: [c.re, c.im], r1, r2, t0, t1, NR, NT, inner, seam };
  }
  // a polar mesh's triangles about c, its points relative to c (meshInstances' origin, so float32 keeps them near c):
  // NR rings from r1 a step dl of log r apart (or at radii), NT cells from the angle t0 a step dt apart (each ring's
  // own, t0 and dt arrays), two triangles a cell as meshInstances lays them out (the polar ring's, svPolarGPU, and a
  // log-polar grid's)
  function svPolarMesh(c, r1, dl, NR, t0, dt, NT, radii = null) {
    const a0 = (i) => (typeof t0 === 'number' ? t0 : t0[i]), d0 = (i) => (typeof dt === 'number' ? dt : dt[i]);
    const px = new Float64Array((NR + 1) * (NT + 1)), py = new Float64Array(px.length);
    for (let i = 0, k = 0; i <= NR; i++) {
      const rho = radii ? radii[i] : r1 * Math.exp(i * dl);
      for (let j = 0; j <= NT; j++, k++) { px[k] = rho * Math.cos(a0(i) + j * d0(i)); py[k] = rho * Math.sin(a0(i) + j * d0(i)); }
    }
    /** @type {Float32Array & {origin?: number[]}} */
    const out = new Float32Array(12 * NR * NT);
    for (let i = 0, t = 0; i < NR; i++) {
      for (let j = 0; j < NT; j++) {
        const a = i * (NT + 1) + j, b = a + 1, d = a + NT + 1, e = d + 1;
        for (const k of [a, b, e, a, e, d]) { out[t++] = px[k]; out[t++] = py[k]; }
      }
    }
    out.origin = c.slice();
    return out;
  }
  // a log-polar grid's id part (svPreShape's)
  const svPreLpId = (L) => ['lp', L.c[0], L.c[1], L.r1, L.r2, L.t0, L.t1, L.NR, L.NT, L.inner ? 1 : 0, L.seams ? L.seams.reduce((a, s) => a + s, 0) : '', L.radii ? L.radii.reduce((a, s) => a + s, 0) : ''].join(',');
  // the log-polar grid x.lp's mesh, kept by x's id in gpu as a shape's (dropShapeGPU frees it): {meshRes, lp}
  function svPreLpGPU(x) {
    let r = gpu.get(x.id);
    if (r && r.meshRes) return r;
    if (!GLR.ok) return null;
    const L = x.lp, { NR, NT } = L, out = svPolarMesh(L.c, L.r1, Math.log(L.r2 / L.r1) / NR, NR, L.seams || L.t0, L.dts || (L.t1 - L.t0) / NT, NT, L.radii);
    r = { fix: {}, meshRes: GLR.createMesh(out), meshKey: x.id, lp: L };
    gpu.set(x.id, r);
    return r;
  }
  // the log-polar grid's skip flags (its mesh r): its cells wholly inside clipWin, and with the frame's sheet key k (below
  // full opacity) those whose corners' box reaches within SV_PRE_BAND k.R and the cell's diagonal of the key's window
  // (svPreSkip's band, svLpNear). Kept per mesh (r.lpSkip)
  function svPreLpSkip(r, k = null) {
    if (!GLR.createSkip) return null;
    const L = r.lp, kw = k && k.win, w = clipWin, key = [w.x0, w.x1, w.y0, w.y1, kw ? [kw.x0, kw.x1, kw.y0, kw.y1, k.R].join(',') : ''].join('|');
    if (r.lpSkip && r.lpSkip.key === key) return r.lpSkip.skip;
    const { NR, NT } = L, dl = Math.log(L.r2 / L.r1) / NR, dt = (L.t1 - L.t0) / NT, flags = new Float32Array(2 * NR * NT);
    const at = (i, j) => { const rho = L.r1 * Math.exp(i * dl), th = L.t0 + j * dt; return [L.c[0] + rho * Math.cos(th), L.c[1] + rho * Math.sin(th)]; };
    for (let i = 0; i < NR; i++) {
      const m = kw ? SV_PRE_BAND * k.R + L.r1 * Math.exp((i + 1) * dl) * Math.hypot(dl, dt) : 0;
      for (let j = 0; j < NT; j++) {
        const q = [at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)];
        if (q.every(([x, y]) => x >= w.x0 && x <= w.x1 && y >= w.y0 && y <= w.y1) || (kw && svLpNear(q, kw, m))) flags[2 * (i * NT + j)] = flags[2 * (i * NT + j) + 1] = 1;
      }
    }
    r.lpSkip = { key, skip: svSkipSet(r.lpSkip && r.lpSkip.skip, r.meshRes, flags) };
    return r.lpSkip.skip;
  }
  // the log-polar grid's draw in svCarryRegions (its mesh r, the frame's sheet key): as the uniform grids', without a
  // fix-up; an apex grid's with none, all its fragments its own below full opacity (the whole plane's mesh's are copies
  // in its disc, svApexShare)
  const svPreLpDraw = (r, key) => ({ res: r.meshRes, L: SV_CARRY_L, skip: r.lp.apex ? null : svPreLpSkip(r, svOpacity() < 1 ? key : null), stand: null, behind: SV_POLAR_BEHIND / 2, own: r.lp.apex ? null : SV_PRE_OWN });
  // (svPreLpLast: the log-polar grids the last sheet drawn took (svPreFor), those of them held in to c (inner), the
  // apex grids among them (apex) with each one's shape (apexes: {c, cc, rA, h, r1, r2, NR, NT, seams, dts, radii,
  // gap, drift}), their centres (cs), their sector edges' angles and outer radius ([t0, t1, r2], es), their cells
  // (cells), the glide's map they were made by (map, a cpuMap spec: svPreMap's), and the whole plane's triangles left
  // out for them (svPreLpAll) and the plain ring's (svPreLpRing), a test hook's)
  let svPreLpLast = { grids: 0, inner: 0, apex: 0, left: 0, ring: 0 };
  const svPreLpCount = (drawn, map = null) => ({ ring: 0, grids: drawn.filter((x) => x.lp).length, inner: drawn.filter((x) => x.lp && x.lp.inner).length, apex: drawn.filter((x) => x.lp && x.lp.apex).length, apexes: drawn.filter((x) => x.lp && x.lp.apex).map(({ lp: L }) => ({ c: L.c, cc: L.cc || null, rA: L.apex, r1: L.r1, r2: L.r2, NR: L.NR, NT: L.NT, seams: L.seams, dts: L.dts, radii: L.radii, gap: L.gap, drift: L.drift, h: L.h })), cs: drawn.filter((x) => x.lp).map((x) => x.lp.c), es: drawn.filter((x) => x.lp).map((x) => [x.lp.t0, x.lp.t1, x.lp.r2]), cells: drawn.reduce((n, x) => n + (x.lp ? x.lp.NR * x.lp.NT : 0), 0), map, left: 0 });
  // the convex polygon q (points [x, y]) cut to the side sg of the line where coordinate ax is at: sg -1 below it, +1 above
  function svLpClip(q, ax, at, sg) {
    const out = [], inn = (p) => sg * (p[ax] - at) >= 0;
    for (let k = 0; k < q.length; k++) {
      const p = q[k], n = q[(k + 1) % q.length];
      if (inn(p)) out.push(p);
      if (inn(p) !== inn(n)) { const s = (at - p[ax]) / (n[ax] - p[ax]); out.push([p[0] + s * (n[0] - p[0]), p[1] + s * (n[1] - p[1])]); }
    }
    return out;
  }
  // whether the log-polar grid L holds the convex polygon q: its distances from c within [r1, r2] (from 0 with the disc
  // inside r1 held, L.inner) and its angles within [t0, t1] (any, for a grid round the whole turn but a hair at the
  // seam); a polygon about c is held only by a grid that holds the disc and the whole turn
  function svLpHolds(L, q) {
    const [cx, cy] = L.c, turn = L.t1 - L.t0 > 2 * Math.PI - 1e-3;
    let sgn = 0, about = true, dMin = Infinity, dMax = 0;
    for (let k = 0; k < q.length; k++) {
      const p = q[k], n = q[(k + 1) % q.length], cr = Math.sign((n[0] - p[0]) * (cy - p[1]) - (n[1] - p[1]) * (cx - p[0]));
      if (cr) { if (sgn && cr !== sgn) about = false; sgn = cr; }
      dMin = Math.min(dMin, segDist(L.c, p, n)); dMax = Math.max(dMax, Math.hypot(p[0] - cx, p[1] - cy));
    }
    if (about) return L.inner && turn;
    if (dMax > L.r2 || (dMin < L.r1 && !L.inner)) return false;
    if (turn) return true;
    const ph = q.map((p) => (((Math.atan2(p[1] - cy, p[0] - cx) - L.t0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
    return Math.max(...ph) - Math.min(...ph) < Math.PI && Math.max(...ph) <= L.t1 - L.t0;
  }
  // whether the points q's box reaches within m of the box kw
  function svLpNear(q, kw, m) {
    const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
    return Math.max(...xs) >= kw.x0 - m && Math.min(...xs) <= kw.x1 + m && Math.max(...ys) >= kw.y0 - m && Math.min(...ys) <= kw.y1 + m;
  }
  // whether the convex polygon q reaches into the band about the sheet key k's window (below full opacity, k given)
  // whose cells the log-polar grid L leaves out (svPreLpSkip): SV_PRE_BAND k.R and twice the diagonal of a cell on the
  // ring out past q's farthest point from c (the grid's last ring at most) (svPreLpSkip leaves out a cell whose corners'
  // box reaches within SV_PRE_BAND k.R and the cell's diagonal of the window, and the cell reaches a diagonal past that
  // box's nearest point; a cell q meets lies no farther out than that ring)
  const svLpBand = (L, q, k) => {
    if (!(k && k.win)) return false;
    return svLpNear(q, k.win, svLpBandM(L, Math.max(...q.map(([x, y]) => Math.hypot(x - L.c[0], y - L.c[1]))), k));
  };
  // the band's width about k's window for the grid L, of a polygon whose farthest point from L's c lies d from it
  function svLpBandM(L, d, k) {
    const dl = Math.log(L.r2 / L.r1) / L.NR, rho = Math.min(L.r2, Math.exp(dl) * d);
    return SV_PRE_BAND * k.R + 2 * rho * Math.hypot(dl, (L.t1 - L.t0) / L.NT);
  }
  // whether a grid of lps holds the part q (svLpHolds), below full opacity clear of the band about the sheet key k's
  // window (svLpBand)
  const svLpHeld = (lps, q, k) => lps.some((x) => svLpHolds(x.lp, q) && !svLpBand(x.lp, q, k));
  // whether the triangle tri ([x, y] corners) reaches past clipWin with each of its parts past it, one a side of it
  // (svLpClip), taken by ok(part)
  function svLpPast(tri, ok) {
    const w = clipWin, inW = ([x, y]) => x >= w.x0 && x <= w.x1 && y >= w.y0 && y <= w.y1;
    if (tri.every(inW)) return false;
    return [[0, w.x0, -1], [0, w.x1, 1], [1, w.y0, -1], [1, w.y1, 1]].every(([ax, at, sg]) => { const part = svLpClip(tri, ax, at, sg); return part.length < 3 || ok(part); });
  }
  // The whole plane's mesh beside a log-polar grid: its triangles past clipWin are stretched cells that span from the
  // window out to c, and a fragment of one takes a source point between its corners, nearer the key's centre than the
  // grid's true one, so its sheet key puts it in front of the grid's (thin shards across the picture of c's
  // neighbourhood). Where a frame draws log-polar grids, the whole plane's mesh r leaves out each triangle with a
  // corner past clipWin whose parts past clipWin (one a side of it) a grid holds each (svLpHolds: the grid draws those
  // points; the rest of the triangle lies inside clipWin, which the window's own mesh draws), below full opacity none
  // of them reaching into the band about the sheet key k's window, whose cells the grid leaves out (svLpBand), with its
  // fix-up fx's (the triangles it leaves out, and its refined pieces the same way): {skip, extra} as svPolarSkip's,
  // extra null without the pieces; null with no log-polar grid among the frame's grids pres. Kept per mesh (r.lpAll)
  function svPreLpAll(r, pres, fx, k = null) {
    const lps = pres.filter((x) => x.lp && !x.lp.apex), aps = svApexOf(pres);
    if ((!lps.length && !aps.length) || !r.mesh || !GLR.createSkip) return null;
    const w = clipWin, kw = k && k.win, ap = (x, y) => svApexIn(aps, x, y);
    const P = svAllSkip(r, 'lpAll', [r.meshKey, w.x0, w.x1, w.y0, w.y1, lps.map((x) => x.id).join(';'), svApexKey(aps), kw ? [kw.x0, kw.x1, kw.y0, kw.y1, k.R].join(',') : ''].join('|'), fx, (ax, ay, bx, by, dx, dy) => (ap(ax, ay) && ap(bx, by) && ap(dx, dy)) || (lps.length > 0 && svLpPast([[ax, ay], [bx, by], [dx, dy]], (part) => svLpHeld(lps, part, k))));
    svPreLpLast.left = P.left;
    return P;
  }
  // A ring cell beside the log-polar grids lps that one of them holds whole (svPreLpRing's quick test): a grid that holds
  // its disc and the whole turn, L.inner, holds a part within its r2 of c (svLpHolds). The parts past clipWin of the
  // triangle (ax, ay), (bx, by), (dx, dy) (svLpPast's, one a side of it) have for vertices its corners on or past
  // clipWin's lines and the points where its edges cross them: when one such grid has each of those within its r2 of
  // c and their box clear of its band (svLpBand, at the farthest of them from c), it holds each part, and svLpBeside
  // answers 1, in plain numbers, as it runs for each cell of the ring; 2 when a grid has the corners past clipWin
  // within its r2 (svPreLpRing's near) but not the rest, which the parts then settle; else 0. bs: svLpBesideOf(lps,
  // k), the grids that hold their disc and the whole turn (holes), clipWin and the sheet key k's window as they are,
  // and the arrays the cells reuse
  function svLpBesideOf(lps, k) {
    const w = clipWin;
    return {
      holes: lps.map((x) => x.lp).filter((L) => L.inner && L.t1 - L.t0 > 2 * Math.PI - 1e-3), w, k, kw: k && k.win,
      lines: [[0, w.x0], [0, w.x1], [1, w.y0], [1, w.y1]], xs: [0, 0, 0], ys: [0, 0, 0], vb: [0, 0, 0, 0, 0],
    };
  }
  // (of the cell in bs.xs, bs.ys: the vertices' box [x0, x1, y0, y1] and their farthest squared distance from L's c,
  // into bs.vb; false when one lies past r2)
  function svLpVerts(bs, L) {
    const { w, lines, xs, ys, vb } = bs, cx = L.c[0], cy = L.c[1], r2 = L.r2 * L.r2;
    const onOut = (x, y) => x <= w.x0 || x >= w.x1 || y <= w.y0 || y >= w.y1;
    vb[0] = vb[2] = Infinity; vb[1] = vb[3] = -Infinity; vb[4] = 0;
    const add = (x, y) => {
      const d2 = (x - cx) ** 2 + (y - cy) ** 2;
      if (d2 > r2) return false;
      vb[0] = Math.min(vb[0], x); vb[1] = Math.max(vb[1], x); vb[2] = Math.min(vb[2], y); vb[3] = Math.max(vb[3], y);
      vb[4] = Math.max(vb[4], d2);
      return true;
    };
    for (let i = 0; i < 3; i++) {
      const px = xs[i], py = ys[i], qx = xs[(i + 1) % 3], qy = ys[(i + 1) % 3];
      if (onOut(px, py) && !add(px, py)) return false;
      for (const [ax, at] of lines) {
        const da = (ax ? py : px) - at, db = (ax ? qy : qx) - at, s = da / (da - db);
        if (da * db < 0 && !add(px + s * (qx - px), py + s * (qy - py))) return false;
      }
    }
    return true;
  }
  function svLpBeside(bs, ax, ay, bx, by, dx, dy) {
    const { w, xs, ys, vb, kw } = bs, out = (x, y) => x < w.x0 || x > w.x1 || y < w.y0 || y > w.y1;
    const pa = out(ax, ay), pb = out(bx, by), pd = out(dx, dy);
    if (!pa && !pb && !pd) return 0;
    xs[0] = ax; xs[1] = bx; xs[2] = dx; ys[0] = ay; ys[1] = by; ys[2] = dy;
    let some = 0;
    for (const L of bs.holes) {
      const cx = L.c[0], cy = L.c[1], r2 = L.r2 * L.r2;
      const inR = (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r2;
      if ((pa && !inR(ax, ay)) || (pb && !inR(bx, by)) || (pd && !inR(dx, dy))) continue;
      some = 2;
      if (!svLpVerts(bs, L)) continue;
      if (!kw) return 1;
      const m = svLpBandM(L, Math.sqrt(vb[4]), bs.k);
      if (vb[1] < kw.x0 - m || vb[0] > kw.x1 + m || vb[3] < kw.y0 - m || vb[2] > kw.y1 + m) return 1;
    }
    return some;
  }
  // The plain outer ring beside the log-polar grids: its cells past clipWin about a grid's c, one that holds c or that
  // the grid's sector edges from c cross (where the cut from c runs, the seam the grid's cells keep clear of), are as
  // stretched as the whole plane's there and lie in front of the grids alike: at x700 about a square root's branch
  // points they lay a fan of both sheets across the cut's tip (#3016); and a cell beside c that does neither is drawn
  // as its corners' images joined straight, across the cut where the map folds about c (a bow-tie and a lens of both
  // sheets on the cut's image). Where a frame draws log-polar grids, the ring's mesh r leaves out each cell one grid
  // may hold (its corners past clipWin within r2 of the grid's c) whose parts past clipWin (one a side of it) are each
  // held by a grid (svLpHeld), and each cell about a c whose parts are each held or land off the view: none of the
  // part's samples (its centroid, its corners, its edges' midpoints and the points halfway from its centroid to its
  // corners) lands in the view a quarter wider (svPreIn), by the glide's map at the grids' twentieth (svPreMap); a
  // sample with no image keeps the cell (the cell's parts that land on screen between the grids' samples are its own to
  // draw). With its fix-up fx's: as svPreLpAll's, {skip, extra, left}; null with no log-polar grid among pres but the
  // apex grids, which lie inside clipWin. Kept per mesh (r.lpRing)
  function svPreLpRing(r, pres, fx, k, pane, src) {
    const lps = pres.filter((x) => x.lp && !x.lp.apex), g = svBetween();
    if (!lps.length || !r.mesh || !GLR.createSkip || g.all) return null;
    const v = pane.view, q = Math.round(g.u * SV_RING_Q), kw = k && k.win, f = svPreMap(g, q, src);
    // (whether the triangle tri holds the point c: no two of its edges see c on opposite sides)
    const holds = (tri, c) => {
      const s = [0, 1, 2].map((i) => { const a = tri[i], b = tri[(i + 1) % 3]; return Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); });
      return !(s.includes(1) && s.includes(-1));
    };
    // (whether the segment p-q2 crosses the ray from c at angle th)
    const crosses = (c, th, p, q2) => {
      const ux = Math.cos(th), uy = Math.sin(th), ex = q2[0] - p[0], ey = q2[1] - p[1], den = ex * uy - ey * ux;
      if (Math.abs(den) < 1e-300) return false;
      const wx = p[0] - c[0], wy = p[1] - c[1], s2 = (wy * ux - wx * uy) / den, t2 = (wy * ex - wx * ey) / den;
      return s2 >= 0 && s2 <= 1 && t2 >= 0;
    };
    const about = (tri) => lps.some((x) => holds(tri, x.lp.c) || [x.lp.t0, x.lp.t1].some((th) => [0, 1, 2].some((i) => crosses(x.lp.c, th, tri[i], tri[(i + 1) % 3]))));
    // (whether one grid may hold each part of the triangle tri past clipWin, as svLpHeld asks: tri reaches past
    // clipWin, each of its corners past it lies within the grid's r2 of its c, and tri is clear of the grid's band
    // (svLpBand); a cell two grids would hold between them is kept)
    const w = clipWin, past = ([x, y]) => x < w.x0 || x > w.x1 || y < w.y0 || y > w.y1;
    const within = (p, { c, r2 }) => {
      const dx = p[0] - c[0], dy = p[1] - c[1];
      return Math.abs(dx) <= r2 && Math.abs(dy) <= r2 && dx * dx + dy * dy <= r2 * r2;
    };
    const near = (tri) => tri.some(past)
      && lps.some(({ lp }) => tri.every((p) => !past(p) || within(p, lp)) && !svLpBand(lp, tri, k));
    const bs = svLpBesideOf(lps, k), wholeOnly = bs.holes.length === lps.length;
    const off = (part) => {
      const n = part.length, cx = part.reduce((t, p) => t + p[0], 0) / n, cy = part.reduce((t, p) => t + p[1], 0) / n, pts = [[cx, cy]];
      for (let i = 0; i < n; i++) { const a = part[i], b = part[(i + 1) % n]; pts.push(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(a[0] + cx) / 2, (a[1] + cy) / 2]); }
      return pts.every(([x, y]) => { const p = f(x, y); return !!p && !svPreIn(p, v, pane.w, pane.h); });
    };
    const P = svAllSkip(r, 'lpRing', [r.meshKey, svPreKey(g, q, v, pane.w, pane.h, src), lps.map((x) => x.id).join(';'), kw ? [kw.x0, kw.x1, kw.y0, kw.y1, k.R].join(',') : ''].join('|'), fx, (ax, ay, bx, by, dx, dy) => {
      const tri = [[ax, ay], [bx, by], [dx, dy]];
      if (!about(tri)) {
        const s = svLpBeside(bs, ax, ay, bx, by, dx, dy);
        if (s === 1) return true;
        return (s === 2 || !wholeOnly) && near(tri) && svLpPast(tri, (part) => svLpHeld(lps, part, k));
      }
      return svLpPast(tri, (part) => svLpHeld(lps, part, k) || off(part));
    });
    svPreLpLast.ring = P.left;
    return P;
  }
  // the whole plane's mesh r's skip flags, kept in r[slot] while key and its fix-up fx stay: the triangles left(ax, ay,
  // bx, by, dx, dy) leaves out and those fx leaves out, and fx's refined pieces ([ax, ay, bx, by, cx, cy] a piece, on the
  // plane) by the same test: {skip, extra (null without the pieces), left (the triangles left out by the test)}. The
  // test's flags on the mesh are kept while key0 stays (r[slot + 'Test']), so a frame whose fix-up alone changes (a
  // glide's, at each t) only adds fx's
  function svAllSkip(r, slot, key0, fx, left) {
    const base = fx && fx.res && fx.res.flags && fx.res.flags.length === r.mesh.tri.length / 3 ? fx.res.flags : null;
    const ex = fx && fx.extraRes && fx.res && fx.res.extra ? fx.res.extra : null, key = key0 + '|' + (base || ex ? fx.mapKey : '');
    let P = r[slot];
    if (P && P.key === key && P.extraRes === (ex ? fx.extraRes : null)) return P;
    const T = r.mesh.tri, Q = r.mesh.src, n = T.length / 3, flags = base ? Float32Array.from(base) : new Float32Array(n);
    let K = r[slot + 'Test'];
    if (!K || K.key !== key0 || K.res !== r.meshRes) {
      K = r[slot + 'Test'] = { key: key0, res: r.meshRes, flags: new Uint8Array(n) };
      for (let t = 0; t < n; t++) {
        const a = 2 * T[3 * t], b = 2 * T[3 * t + 1], d = 2 * T[3 * t + 2];
        if (left(Q[a], Q[a + 1], Q[b], Q[b + 1], Q[d], Q[d + 1])) K.flags[t] = 1;
      }
    }
    let nl = 0;
    for (let t = 0; t < n; t++) if (!flags[t] && K.flags[t]) { flags[t] = 1; nl++; }
    if (!P || P.res !== r.meshRes) P = r[slot] = { res: r.meshRes, skip: null };
    Object.assign(P, { skip: svSkipSet(P.skip, r.meshRes, flags), left: nl, extraRes: ex ? fx.extraRes : null, extra: null, key });
    if (ex) {
      const fe = new Float32Array(ex.length / 6);
      for (let t = 0, i = 0; t < fe.length; t++, i += 6) {
        if (left(ex[i], ex[i + 1], ex[i + 2], ex[i + 3], ex[i + 4], ex[i + 5])) fe[t] = 1;
      }
      P.extra = GLR.createSkip(fx.extraRes, fe);
    }
    return P;
  }
