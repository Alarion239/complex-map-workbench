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
  // - its rings and angles: those of the samples that land in the view (a quarter wider each way), a sample's step wider
  //   each way, the angles within the turn from the seam, a hair inside it (SV_LP_EPS); with the innermost ring in the
  //   view, on in to c (an octave a ring, at most SV_LP_IN) to a ring the map lands within a pixel, the disc inside it
  //   held by the grid;
  // - its cells from the zoom: a step of log r and of angle that the map lands SV_LP_PX of the view's pixels long, at the
  //   SV_LP_Q quantile of the samples' rates (the lesser of the outward and the anticlockwise step's, over the step), at
  //   most SV_LP_CELLS cells (both steps grown alike past it), at least SV_LP_MIN a side.
  // The grid is built by the idle job as the box's uniform mesh is (svPreAhead), relative to c (meshInstances' origin),
  // so float32 keeps its points near c, and drawn as the uniform grids are: behind the whole plane's mesh, its cells
  // wholly inside clipWin left out, and below full opacity those within the key window's band (svPreLpSkip). Its cells
  // are the map's own: no tiling fix-up
  const SV_LP_NT = 128, SV_LP_PER = 8, SV_LP_OCT = 12, SV_LP_PX = 3, SV_LP_Q = 0.95, SV_LP_CELLS = 65536, SV_LP_MIN = 8, SV_LP_EPS = 1e-6, SV_LP_JUMP = 8, SV_LP_BISECT = 24, SV_LP_IN = 24;
  // the distance from the point p to the box b (0 inside it)
  const svLpDist = (p, b) => Math.hypot(Math.max(b.x0 - p.re, 0, p.re - b.x1), Math.max(b.y0 - p.im, 0, p.im - b.y1));
  // the singular points of plane b's glide map at t from source plane src that the grids are meshed about: its sheet key's
  // and the accumulation points in its window, and, once plane b's pole tracks are whole (svPoleLast), their poles at t.
  // Unlike svSheetKeyAt it starts no step of the tracks and no seed search: the idle job's slices stay its own
  function svPreLpSing(b, t, src) {
    const k = src ? svSrcKey(svSheetKey(b, src), b) : svSheetKey(b), out = (k.sing || []).slice();
    if (!(t > 0 && t < 1)) return Object.assign(out, { per: k.per || null });
    out.per = invHomPer(src, b, t);
    const plan = invPlan(src, b);
    try { if (plan && plan.ok) out.push(...Inverse.accumulation(plan, k.win)); } catch (e) { /* no accumulation points */ }
    const L = src ? null : svPoleLast.get(b);
    if (L && L.sig === chainSig[b]) out.push(...svTracksAt(L.tr, t));
    return out;
  }
  // box b's log-polar grid, its map f (source point -> image, or null) at view v in a pw x ph pane, about the point of
  // sing nearest the box within its diagonal: {c, r1, r2, t0, t1, NR, NT}, or null (no such point, or no sample lands
  // in the view): a generator that pauses every 64 evaluations of the map
  function* svPreLp(b, f, v, pw, ph, sing) {
    const D = Math.hypot(b.x1 - b.x0, b.y1 - b.y0);
    // (each point's copy nearest the box modulo the map's period, sing.per: the sheet key holds one point of each class)
    const per = sing && sing.per, bc = C((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
    let c = null;
    for (const p0 of sing || []) {
      if (!p0 || !CX.isFin(p0)) continue;
      const n = per ? Math.round(((bc.re - p0.re) * per.re + (bc.im - p0.im) * per.im) / (per.re * per.re + per.im * per.im)) : 0, p = n ? C(p0.re + n * per.re, p0.im + n * per.im) : p0;
      if (svLpDist(p, b) < D && (!c || svLpDist(p, b) < svLpDist(c, b))) c = p;
    }
    if (!c) return null;
    const far = Math.max(Math.hypot(b.x0 - c.re, b.y0 - c.im), Math.hypot(b.x1 - c.re, b.y0 - c.im), Math.hypot(b.x0 - c.re, b.y1 - c.im), Math.hypot(b.x1 - c.re, b.y1 - c.im));
    const lo = Math.max(svLpDist(c, b), D * Math.pow(2, -SV_LP_OCT)), dl = Math.LN2 / SV_LP_PER, NJ = SV_LP_NT, dt = 2 * Math.PI / NJ;
    const NI = Math.max(1, Math.ceil(Math.log(far / lo) / dl)), hw = 0.625 * pw / v.s, hh = 0.625 * ph / v.s;
    // (the samples: ring i, column j at angle -pi + (j + 1/2) dt, so none lies on the seam's ray; W their images (null:
    // outside the box, or none), hit: in the view a quarter wider)
    const W = new Array((NI + 1) * NJ).fill(null), hit = new Uint8Array(W.length);
    for (let i = 0, n = 0; i <= NI; i++) {
      const r = lo * Math.exp(i * dl);
      for (let j = 0; j < NJ; j++) {
        const a = -Math.PI + (j + 0.5) * dt, x = c.re + r * Math.cos(a), y = c.im + r * Math.sin(a);
        if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue;
        const p = f(x, y), k = i * NJ + j;
        W[k] = p;
        if (p && Math.abs(p.re - v.cx) <= hw && Math.abs(p.im - v.cy) <= hh) hit[k] = 1;
        if (++n % 64 === 0) yield;
      }
    }
    // (the rings the hits span, and at each hit the map's rate: the lesser of its steps outward (inward on the last ring)
    // and anticlockwise, each over its step, a conformal map stretching both alike. A cut from c: an anticlockwise step
    // SV_LP_JUMP times the outward one or more, at any sample, its column boundary voted for, with the first ring seen)
    let i0 = Infinity, i1 = -1;
    const rate = [], votes = new Uint16Array(NJ), ringOf = new Int32Array(NJ).fill(-1);
    for (let k = 0; k < W.length; k++) {
      const p = W[k];
      if (!p) continue;
      const i = Math.floor(k / NJ), j = k % NJ, po = i < NI ? W[k + NJ] : W[k - NJ], pa = W[i * NJ + (j + 1) % NJ];
      const ro = po ? CX.abs(CX.sub(po, p)) / dl : null, ra = pa ? CX.abs(CX.sub(pa, p)) / dt : null;
      if (ro !== null && ra !== null && ra > SV_LP_JUMP * ro) { const J = (j + 1) % NJ; votes[J]++; if (ringOf[J] < 0) ringOf[J] = i; }
      if (!hit[k]) continue;
      i0 = Math.min(i0, i); i1 = Math.max(i1, i);
      const m = ro !== null && ra !== null ? Math.min(ro, ra) : ro !== null ? ro : ra;
      if (m !== null) rate.push(m);
    }
    if (i1 < 0) return null;
    // (the seam: the cut most voted for, its angle bisected between the two samples beside it on the first ring that
    // voted for it; none: the middle of the widest run of columns with no hit, the ray at angle pi when every column
    // has one)
    let J = -1, seam = Math.PI;
    for (let j = 0, best = 0; j < NJ; j++) if (votes[j] > best) { best = votes[j]; J = j; }
    if (J < 0) {
      const col = new Uint8Array(NJ);
      for (let k = 0; k < W.length; k++) if (hit[k]) col[k % NJ] = 1;
      for (let j = 0, best = 0; j < NJ; j++) {
        if (col[j] || !col[(j + NJ - 1) % NJ]) continue;
        let n = 0;
        while (n < NJ && !col[(j + n) % NJ]) n++;
        if (n > best) { best = n; seam = -Math.PI + (j + n / 2) * dt; }
      }
    }
    if (J >= 0) {
      const i = ringOf[J], r = lo * Math.exp(i * dl);
      let a = -Math.PI + (J - 0.5) * dt, e = a + dt, fa = W[i * NJ + (J + NJ - 1) % NJ], fe = W[i * NJ + J];
      for (let n = 0; n < SV_LP_BISECT; n++) {
        const m = (a + e) / 2, fm = f(c.re + r * Math.cos(m), c.im + r * Math.sin(m));
        if (!fm) break;
        if (CX.abs(CX.sub(fm, fa)) <= CX.abs(CX.sub(fm, fe))) { a = m; fa = fm; } else { e = m; fe = fm; }
      }
      seam = (a + e) / 2;
      yield;
    }
    // (the sector: the hits' angles past the seam, a sample's step wider each way, within the turn from it)
    let p0 = Infinity, p1 = -Infinity;
    for (let k = 0; k < W.length; k++) {
      if (!hit[k]) continue;
      const ph0 = (((-Math.PI + (k % NJ + 0.5) * dt - seam) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      p0 = Math.min(p0, ph0); p1 = Math.max(p1, ph0);
    }
    const t0 = seam + Math.max(SV_LP_EPS, p0 - dt), t1 = seam + Math.min(2 * Math.PI - SV_LP_EPS, p1 + dt);
    let r1 = lo * Math.exp(Math.max(0, i0 - 1) * dl), inner = false;
    const r2 = lo * Math.exp((i1 + 1) * dl);
    // (the innermost ring in the view: the grid goes on in to c, an octave a ring (at most SV_LP_IN), to a ring whose
    // samples land within a pixel of each other, the disc inside it the map's picture of about a point, and so held by
    // the grid (inner); a ring with a sample the map has no image for stops it short)
    for (let m = 1; i0 === 0 && m <= SV_LP_IN && !inner; m++) {
      const r = lo * Math.pow(2, -m);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, fin = true;
      for (let j = 0; j < NJ && fin; j++) {
        const a = -Math.PI + (j + 0.5) * dt, p = f(c.re + r * Math.cos(a), c.im + r * Math.sin(a));
        if (!p) fin = false;
        else { x0 = Math.min(x0, p.re); x1 = Math.max(x1, p.re); y0 = Math.min(y0, p.im); y1 = Math.max(y1, p.im); }
      }
      if (!fin) break;
      r1 = r;
      inner = Math.hypot(x1 - x0, y1 - y0) * v.s < 1;
      yield;
    }
    // (the steps from the zoom: the rates' SV_LP_Q quantile)
    rate.sort((x, y) => x - y);
    const R = rate.length ? rate[Math.min(rate.length - 1, Math.floor(SV_LP_Q * rate.length))] : 0;
    if (!(R > 0)) return null;
    let NR = Math.ceil(Math.log(r2 / r1) * v.s * R / SV_LP_PX), NT = Math.ceil((t1 - t0) * v.s * R / SV_LP_PX);
    if (NR * NT > SV_LP_CELLS) { const g = Math.sqrt(NR * NT / SV_LP_CELLS); NR = Math.floor(NR / g); NT = Math.floor(NT / g); }
    NR = Math.max(SV_LP_MIN, NR); NT = Math.max(SV_LP_MIN, NT);
    return { c: [c.re, c.im], r1, r2, t0, t1, NR, NT, inner };
  }
  // a log-polar grid's id part (svPreShape's)
  const svPreLpId = (L) => ['lp', L.c[0], L.c[1], L.r1, L.r2, L.t0, L.t1, L.NR, L.NT, L.inner ? 1 : 0].join(',');
  // the log-polar grid x.lp's mesh, kept by x's id in gpu as a shape's (dropShapeGPU frees it): {meshRes, lp}
  function svPreLpGPU(x) {
    let r = gpu.get(x.id);
    if (r && r.meshRes) return r;
    if (!GLR.ok) return null;
    const L = x.lp, { NR, NT } = L, dl = Math.log(L.r2 / L.r1) / NR, dt = (L.t1 - L.t0) / NT;
    // (the points relative to c; two triangles a cell, as meshInstances lays them out)
    const px = new Float64Array((NR + 1) * (NT + 1)), py = new Float64Array(px.length);
    for (let i = 0, k = 0; i <= NR; i++) {
      const rho = L.r1 * Math.exp(i * dl);
      for (let j = 0; j <= NT; j++, k++) { const th = L.t0 + j * dt; px[k] = rho * Math.cos(th); py[k] = rho * Math.sin(th); }
    }
    /** @type {Float32Array & {origin?: number[]}} */
    const out = new Float32Array(12 * NR * NT);
    for (let i = 0, t = 0; i < NR; i++) {
      for (let j = 0; j < NT; j++) {
        const a = i * (NT + 1) + j, b = a + 1, c = a + NT + 1, e = c + 1;
        for (const k of [a, b, e, a, e, c]) { out[t++] = px[k]; out[t++] = py[k]; }
      }
    }
    out.origin = L.c.slice();
    r = { fix: {}, meshRes: GLR.createMesh(out), meshKey: x.id, lp: L };
    gpu.set(x.id, r);
    return r;
  }
  // the log-polar grid's skip flags (its mesh r): its cells wholly inside clipWin, and with the frame's sheet key k (below
  // full opacity) those with a corner within SV_PRE_BAND k.R and the cell's diagonal of the key's window (svPreSkip's
  // band). Kept per mesh (r.lpSkip)
  function svPreLpSkip(r, k = null) {
    if (!GLR.createSkip) return null;
    const L = r.lp, kw = k && k.win, w = clipWin, key = [w.x0, w.x1, w.y0, w.y1, kw ? [kw.x0, kw.x1, kw.y0, kw.y1, k.R].join(',') : ''].join('|');
    if (r.lpSkip && r.lpSkip.key === key) return r.lpSkip.skip;
    const { NR, NT } = L, dl = Math.log(L.r2 / L.r1) / NR, dt = (L.t1 - L.t0) / NT, flags = new Float32Array(2 * NR * NT);
    const at = (i, j) => { const rho = L.r1 * Math.exp(i * dl), th = L.t0 + j * dt; return [L.c[0] + rho * Math.cos(th), L.c[1] + rho * Math.sin(th)]; };
    for (let i = 0; i < NR; i++) {
      const m = kw ? SV_PRE_BAND * k.R + L.r1 * Math.exp((i + 1) * dl) * Math.hypot(dl, dt) : 0;
      for (let j = 0; j < NT; j++) {
        let inside = true, band = false;
        for (const [x, y] of [at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)]) {
          inside = inside && x >= w.x0 && x <= w.x1 && y >= w.y0 && y <= w.y1;
          band = band || (!!kw && x >= kw.x0 - m && x <= kw.x1 + m && y >= kw.y0 - m && y <= kw.y1 + m);
        }
        if (inside || band) flags[2 * (i * NT + j)] = flags[2 * (i * NT + j) + 1] = 1;
      }
    }
    r.lpSkip = { key, skip: svSkipSet(r.lpSkip && r.lpSkip.skip, r.meshRes, flags) };
    return r.lpSkip.skip;
  }
  // the log-polar grid's draw in svCarryRegions (its mesh r, the frame's sheet key): as the uniform grids', without a fix-up
  const svPreLpDraw = (r, key) => ({ res: r.meshRes, L: SV_CARRY_L, skip: svPreLpSkip(r, svOpacity() < 1 ? key : null), stand: null, behind: SV_POLAR_BEHIND / 2, own: SV_PRE_OWN });
  // (svPreLpLast: the log-polar grids the last sheet drawn took (svPreFor), those of them held in to c (inner), and
  // the whole plane's triangles it left out for them (svPreLpAll), a test hook's)
  let svPreLpLast = { grids: 0, inner: 0, left: 0 };
  const svPreLpCount = (drawn) => ({ grids: drawn.filter((x) => x.lp).length, inner: drawn.filter((x) => x.lp && x.lp.inner).length, left: 0 });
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
  // whether the convex polygon q reaches into the band about the sheet key k's window (below full opacity, k given)
  // whose cells the log-polar grid L leaves out (svPreLpSkip): SV_PRE_BAND k.R and twice its largest cell's diagonal
  // (svPreLpSkip leaves out a cell with a corner within SV_PRE_BAND k.R and the cell's diagonal of the window, and the
  // cell reaches a diagonal past that corner)
  function svLpBand(L, q, k) {
    const kw = k && k.win;
    if (!kw) return false;
    const m = SV_PRE_BAND * k.R + 2 * L.r2 * Math.hypot(Math.log(L.r2 / L.r1) / L.NR, (L.t1 - L.t0) / L.NT);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return x1 >= kw.x0 - m && x0 <= kw.x1 + m && y1 >= kw.y0 - m && y0 <= kw.y1 + m;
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
    const lps = pres.filter((x) => x.lp);
    if (!lps.length || !r.mesh || !GLR.createSkip) return null;
    const w = clipWin, base = fx && fx.res && fx.res.flags && fx.res.flags.length === r.mesh.tri.length / 3 ? fx.res.flags : null;
    const ex = fx && fx.extraRes && fx.res && fx.res.extra ? fx.res.extra : null;
    const kw = k && k.win, key = [r.meshKey, w.x0, w.x1, w.y0, w.y1, lps.map((x) => x.id).join(';'), base || ex ? fx.mapKey : '', kw ? [kw.x0, kw.x1, kw.y0, kw.y1, k.R].join(',') : ''].join('|');
    let P = r.lpAll;
    if (P && P.key === key && P.extraRes === (ex ? fx.extraRes : null)) { svPreLpLast.left = P.left; return P; }
    // (the triangle's parts past clipWin, one a side of it, each held by a grid: svLpHolds)
    const sides = [[0, w.x0, -1], [0, w.x1, 1], [1, w.y0, -1], [1, w.y1, 1]];
    const left = (ax, ay, bx, by, dx, dy) => {
      if (ax >= w.x0 && ax <= w.x1 && ay >= w.y0 && ay <= w.y1 && bx >= w.x0 && bx <= w.x1 && by >= w.y0 && by <= w.y1 && dx >= w.x0 && dx <= w.x1 && dy >= w.y0 && dy <= w.y1) return false;
      const tri = [[ax, ay], [bx, by], [dx, dy]];
      return sides.every(([ax2, at, sg]) => { const part = svLpClip(tri, ax2, at, sg); return part.length < 3 || lps.some((x) => svLpHolds(x.lp, part) && !svLpBand(x.lp, part, k)); });
    };
    const T = r.mesh.tri, P0 = r.mesh.src, n = T.length / 3, flags = base ? Float32Array.from(base) : new Float32Array(n);
    let nl = 0;
    for (let t = 0; t < n; t++) {
      const a = 2 * T[3 * t], b = 2 * T[3 * t + 1], d = 2 * T[3 * t + 2];
      if (!flags[t] && left(P0[a], P0[a + 1], P0[b], P0[b + 1], P0[d], P0[d + 1])) { flags[t] = 1; nl++; }
    }
    if (!P || P.res !== r.meshRes) P = r.lpAll = { res: r.meshRes, skip: null };
    P.left = nl;
    P.skip = svSkipSet(P.skip, r.meshRes, flags);
    // (the fix-up's pieces: [ax, ay, bx, by, cx, cy] a piece, on the plane)
    P.extraRes = ex ? fx.extraRes : null;
    P.extra = null;
    if (ex) {
      const m = ex.length / 6, fe = new Float32Array(m);
      for (let t = 0; t < m; t++) if (left(ex[6 * t], ex[6 * t + 1], ex[6 * t + 2], ex[6 * t + 3], ex[6 * t + 4], ex[6 * t + 5])) fe[t] = 1;
      P.extra = GLR.createSkip(fx.extraRes, fe);
    }
    P.key = key;
    svPreLpLast.left = P.left;
    return P;
  }
