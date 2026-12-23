  // ---------------- the Landscape's carried surface (a part of the steps view): the outer far ring's copies' strip and walls, which svPatchZ places its points by ----------------
  // the angle at grid column i of n, radius r, of an outer far ring with its copies' strip dup ([n.x, n.y, half-width, 1],
  // svLandFar): the strip's edges cross the circle at ±b from its normal n and from -n, b = acos(half-width / r); the
  // columns up to the gap h (GLR.dupGap) run from +b to -b about n, the rest from +b to -b about -n. So the
  // grid's outermost columns lie on the strip's edges and its cells cover the ring outside the strip; the cells between
  // columns h and h + 1 span the strip and are left out (LAND_CARRY_VS), its points drawn by their copies
  function svDupTheta(d, i, r, n) {
    const h = GLR.dupGap(n), b = Math.acos(Math.min(1, d[2] / r)), tn = Math.atan2(d[1], d[0]);
    return i <= h ? tn + b - (2 * b * i) / h : tn + Math.PI + b - (2 * b * (i - h - 1)) / (n - 2 - h);
  }
  // The outer far ring's walls: with the height Re or Im of a value (S.height), where it crosses 0 so steeply that half a
  // column of the ring away on either side (at GLR.CARRY_FAR_N[1] points a side) it is already past the height's scale in
  // the box (the median of |value| at LAND_WALL_BOX points of it): the log's Im z = r sin(theta) at theta = 0 and pi, a wall
  // much narrower than a column, which a column's chord would facet. Found on the rings at LAND_WALL_AT of the ring's
  // span (in its log radius), at LAND_WALL_FINE points a column, the crossing bisected; kept where the rings agree to a
  // column. {d: their angles in the order the ring's decreasing angle meets them, from [0, 2 pi), e: LAND_WALL_E, b:
  // LAND_WALL_B} for the ring's columns to crowd toward them (GLR.wallTheta, CARRY_ZIN), or null: none, or more than
  // GLR.WALL_SLOTS. The height's map does not move with the glide, so they are measured once per chain, carry and ring
  const LAND_WALL_AT = [0.3, 0.45, 0.6], LAND_WALL_FINE = 8, LAND_WALL_E = 1e-4, LAND_WALL_B = 0.85, svLandWallMemo = new Map();
  // a frame that draws the other sheets' copies (carry.copies): its walls' cell svLandWallE each side of the wall. There
  // the principal surface's and the copies' rings tear along the cut, and the seams (svGlideSeams) fill the gap, which at
  // LAND_WALL_E's width is under a pixel: the seams' fill would meet the pixel centres in dashes. LAND_WALL_E_COPIES stays
  // under the jump rule's reach (CARRY_JUMP_J times an arc's first column, half of it each side: 0.023 on a ring of 96
  // points with one wall), past which the wall's cell would tear where the surface is whole across it; and under
  // LAND_WALL_GAP of the shortest arc between two walls, whose columns are then few and short, and whose layout a cell
  // as wide as the arc would leave out (never under LAND_WALL_E). The same layout object each time for a width (svLandWallsWide), so the ring's
  // places are made again only with the walls
  const LAND_WALL_E_COPIES = 1e-2, LAND_WALL_GAP = 0.15, svLandWallsWide = new WeakMap();
  let svLandWallE = LAND_WALL_E_COPIES;   // (a test hook's width in its place: __cmwSteps({ wallE }))
  // The reach of the carried geometry toward the plane the frame arrives at (#3243): the outer far ring's radius and a
  // patch's inner radius about a pole or branch point (svLandFar, svLandPatches), so that win, the arrival plane's own
  // box (landBox of the carry's view vb), is covered once the map has arrived, and on the way there. The glide's map at
  // each of LAND_REACH_TS (a map at rest, mode 0, alone) is read on circles about c, the radius going out
  // LAND_REACH_GROW times a circle from r toward bound (an outer reach) or in as many times (an inner one): the reach
  // is the circle past the last one with a point in win, after two circles in a row with none (an image can leave the
  // window and come back); inward, a circle counts only while its image spreads over more than 1/LAND_REACH_SPREAD of
  // the window's size, as about a point where the map is singular (log's 0), not about a point where it is smooth (a
  // zero of a glide's homotopy at its own t, which the maps read pass by), whose small circles land on the point's own
  // image. A circle is read at LAND_REACH_PTS points, doubled to at most LAND_REACH_PTS_MAX while two images next to
  // each other lie further apart than win's size (an image arc across the window falls between them). The radius stops
  // where the GPU could no longer place the ring: CARRY_ZIN places its points in float32, and a step's GLSL squares its
  // input (|z|² in log and in a division), so each value on the way, the circle's points and their images in every
  // plane from s to b (svLandEnd's, and the glide's own at each t), stays under F32_STAGE_MAX; and, outward, at
  // LAND_REACH_MAX, inward at the patch's float32 floor, and LAND_REACH_MIN, whose square is still a float32 above its
  // least normal value. A step's own powers show in the next plane's values; a custom formula's inner terms (z⁴ in
  // z⁴/(z³ + 1), whose value is near z) do not, nor do a polynomial's or rational step's Horner sums, so they are read
  // too, at each step's input (svLandInner): the GPU forms them, and past float32 a renderer may make NaN of one or a
  // finite place far off. Past the reach the plane stays bare.
  // Each answer is kept per key (the chain, the map but its t, win, the circle and the bound) in memo: the far rings' in
  // svLandReachMemo, the patches' in svLandPatchMemo (a patch's point is a pole that a glide's map may move each frame, so
  // its keys come and go): one far ring search a glide
  const LAND_REACH_PTS = 16, LAND_REACH_PTS_MAX = 128, LAND_REACH_GROW = 8, LAND_REACH_MAX = 1e18, LAND_REACH_MIN = 1e-18, LAND_REACH_SPREAD = 64;
  // F32_STAGE_MAX: the largest value on the way (a circle's point, its image in a plane, a glide's or span's at its t) the
  // reach lets the GPU form: a step's GLSL squares its input once (|z|² in log, in a division), and 1e18² = 1e36 stays
  // under float32's largest, 3.4e38, so every such square is finite (whether close is the place rows', steps_land_reach)
  const F32_STAGE_MAX = 1e18, LAND_REACH_TS = [0.25, 0.5, 0.75, 1], svLandReachMemo = new Map(), svLandPatchMemo = new Map();
  // the map from plane s to the plane a frame arrives at, mode 0 (a glide's, mode 1 or 3, or a map at rest's)
  const svLandEnd = (map) => ({ mode: 0, a: map.mode === 0 ? map.a : map.base || 0, b: map.mode === 1 ? map.hi : map.b });
  // the float32 floor of a patch about the point b: 32 float32 spacings at its larger coordinate (CARRY_ZIN places a ring's
  // points in float32, and a narrower ring rounds onto a few points about it, out of their order round it); at 0, none
  const svLandF32 = (b) => 32 * 2 ** (Math.floor(Math.log2(Math.fround(Math.max(Math.abs(b.re), Math.abs(b.im))))) - 23);
  // svLandRatBound(bk) -> r ↦ |c| (r + R)^d for a step drawn by a rational zoom path (bk.nat.kind 'ratzoom', its natData's
  // P and Q, highest degree first), else null: the Möbius, Joukowski and power paths form nothing past their values
  function svLandRatBound(bk) {
    const nd = bk.nat && bk.nat.kind === 'ratzoom' ? bk.natData : null;
    if (!nd || !Array.isArray(nd.P) || !Array.isArray(nd.Q)) return null;
    const PQ = [nd.P, nd.Q].filter((P) => P.length && CX.abs(P[0]) > 0), d = Math.max(nd.P.length, nd.Q.length) - 1;
    if (!(d > 0) || !PQ.length) return null;
    const R = 1 + Math.max(0, ...PQ.flatMap((P) => P.slice(1).map((c) => CX.abs(c) / CX.abs(P[0]))));
    const c = Math.max(...PQ.map((P) => CX.abs(P[0])));
    return (r) => c * (r + R) ** d;
  }
  // svLandHorner(b) -> (x, track) ↦ the sums a polynomial or rational step's GLSL forms at its input x (glsl.js: Horner,
  // p = p z + c, for the numerator and the denominator), each to track; null for any other step
  function svLandHorner(b) {
    const id = b && b.def && b.def.id, v = b && b.vals;
    const lists = !v ? null : id === 'poly' ? [v.co] : id === 'rational' ? [v.p, v.q] : null;
    if (!lists || !lists.every(Array.isArray)) return null;
    return (x, track) => {
      for (const co of lists) { let p = C(0, 0); for (const c of CX.polyTrim(co)) { p = CX.add(CX.mul(p, x), c); track(p); } }
    };
  }
  // svLandInner(end, m) -> [z ↦ the largest modulus a step on the way forms past its value]: one for each step k in
  // (end.a, end.b] that forms such terms, at its input on map m: a span's (mode 3) at its t where step k lies inside it
  // (the steps before k mid-homotopy, as its own planes are read), else the map from plane end.a to plane k − 1 at rest,
  // which a glide's input to its step is (mode 1: the planes before it stay at rest). Such terms are a polynomial or
  // rational step's Horner sums (svLandHorner: |P(x)| where its value is P(x)/Q(x)); a custom formula's own terms
  // (Expr.compile's track), and, where it is recognized as a chain of catalog steps (b.rec, which the GPU draws), each
  // piece's in turn; and where a rational step or formula moves (the glide's step, or inside the span), its path's
  // (natpaths' ratPath: products of its zeros' and poles' factors, up to |c| (|x| + R)^d: d its larger degree, c its
  // larger leading coefficient, R the roots' bound 1 + max |cᵢ/c|, Cauchy; svLandRatBound)
  function svLandInner(end, m) {
    const out = [];
    for (let k = end.a + 1; k <= end.b; k++) {
      const st = S.steps[k - 1], bk = built[k - 1];
      if (!st || !bk) continue;
      let mx = 0;
      const track = (v) => { const r = CX.abs(v); if (r > mx) mx = r; };
      const custom = st.type === 'custom' && bk.ast ? Expr.compile(bk.ast, { theta: svCut(st) * Math.PI / 180, track }) : null;
      const pieces = (bk.rec ? bk.rec.built : [bk]).map((b) => ({ f: b.f, H: svLandHorner(b) }));
      const inSpan = m.mode === 3 && k - 1 > m.a, moving = (m.mode === 1 && m.hi === k) || (m.mode === 3 && k > m.a && k <= m.b);
      const rat = moving ? svLandRatBound(bk) : null;
      if (!custom && !rat && !pieces.some((q) => q.H)) continue;
      const G = inSpan ? cpuMap(Object.assign({}, m, { b: k - 1 })) : k - 1 > end.a ? cpuMap({ mode: 0, a: end.a, b: k - 1 }) : null;
      out.push((z) => {
        mx = 0;
        try {
          const x = G ? G(z) : z;
          if (!x || !CX.isFin(x)) return 0;
          if (custom) custom(x);
          if (rat) track(C(rat(CX.abs(x)), 0));
          let u = x;
          for (const q of pieces) { if (!u || !CX.isFin(u)) break; if (q.H) q.H(u, track); u = q.f(u); }
        } catch (e) { /* (a point the step cannot be read at) */ }
        return mx;
      });
    }
    return out;
  }
  // the patch q ([x, y, r0, r1], svLandPatches) with its inner radius as near its point as the plane the map arrives at
  // needs (svLandReach, down to the float32 floor and LAND_REACH_MIN, no farther out than half r1). n0, a branch point's
  // patch: its rings' count (its fifth entry, at least n0) is the one its step in log r gives from its inner radius before
  // the reach; a pole's patch keeps its GLR.CARRY_POLE_N rings. Either way the reach keeps the count and the step grows
  // with ln(r1/r0): the grid is N x N, so more rings would be as many more points round each, and about a log's point
  // (the one a reach moves in for) a ring's radius goes to a line of Re, which a coarser step draws as well
  function svLandReachPatch(map, win, q, step, n0) {
    const p = C(q[0], q[1]), r0 = q[2];
    q[2] = Math.min(svLandReach(map, win, p, q[2], Math.max(svLandF32(p), LAND_REACH_MIN), svLandPatchMemo), q[3] / 2);
    if (n0) q[4] = Math.max(n0, 1 + Math.ceil(Math.log(q[3] / r0) / step));
    return q;
  }
  function svLandReach(map, win, c, r, bound, memo = svLandReachMemo) {
    const end = map && svLandEnd(map);
    if (!end || !win || end.a === end.b || !(r > 0) || r === bound) return r;
    const key = JSON.stringify([chainSig[nSteps()], map.mode, map.base, map.hi, map.a, map.b, map.post, win.x0, win.x1, win.y0, win.y1, c.re, c.im, r, bound]);
    if (memo.has(key)) return memo.get(key);
    // (each map read, F, with the values on the way that depend on its t, own: a span's planes inside it; and the planes at
    // rest on the way, the same for every t: a glide's before its last step, a span's before it)
    const maps = map.mode === 0 ? [map] : LAND_REACH_TS.map((t) => Object.assign({}, map, { t }));
    const ownOf = (m) => (m.mode === 3 ? Array.from({ length: Math.max(0, m.b - m.a - 1) }, (_, k) => cpuMap(Object.assign({}, m, { b: m.a + 1 + k }))) : []);
    const reads = maps.map((m) => ({ F: cpuMap(m), own: ownOf(m), inner: svLandInner(end, m) })).filter((q) => q.F);
    const rest = map.mode === 1 ? map.hi - 1 : map.mode === 3 ? map.a : end.b - 1, stages = [];
    for (let j = end.a + 1; j <= rest; j++) stages.push(cpuMap({ mode: 0, a: end.a, b: j }));
    const size = Math.max(win.x1 - win.x0, win.y1 - win.y0), safe = (z) => CX.isFin(z) && CX.abs(z) <= F32_STAGE_MAX;
    const at = (f, z) => { try { return f(z); } catch (e) { return null; } };
    const out = bound > r, next = (rr) => (out ? Math.min(bound, rr * LAND_REACH_GROW) : Math.max(bound, rr / LAND_REACH_GROW));
    // (the circle of radius rr: 'over' where a value on the way is past the float32 bound, 'in' where an image lies in win)
    const circle = (rr) => {
      const big = (w) => !!w && CX.isFin(w) && CX.abs(w) > F32_STAGE_MAX;
      for (let n = LAND_REACH_PTS; ; n *= 2) {
        const zs = [];
        for (let k = 0; k < n; k++) {
          const th = (2 * Math.PI * (k + 0.5)) / n, z = C(c.re + rr * Math.cos(th), c.im + rr * Math.sin(th));
          if (!safe(z) || stages.some((G) => big(at(G, z)))) return 'over';
          zs.push(z);
        }
        let wide = false;
        for (const { F, own, inner } of reads) {
          let inWin = false, prev = null, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
          for (const z of zs) {
            const w = at(F, z);
            if (big(w) || own.some((G) => big(at(G, z))) || inner.some((I) => I(z) > F32_STAGE_MAX)) return 'over';
            if (!w || !CX.isFin(w)) continue;
            if (w.re >= win.x0 && w.re <= win.x1 && w.im >= win.y0 && w.im <= win.y1) inWin = true;
            if (prev && CX.abs(CX.sub(w, prev)) > size) wide = true;
            prev = w; x0 = Math.min(x0, w.re); x1 = Math.max(x1, w.re); y0 = Math.min(y0, w.im); y1 = Math.max(y1, w.im);
          }
          // (outward, a point in the window is reach to go on with; inward, only an image still spread over the window: a
          // circle about a point where the map is singular (log's 0: its image spans 2π in Im) and not one where it is
          // smooth, whose small circles all land on the point's own image)
          if (inWin && (out || Math.max(x1 - x0, y1 - y0) > size / LAND_REACH_SPREAD)) return 'in';
        }
        if (!wide || n >= LAND_REACH_PTS_MAX) return 'miss';
      }
    };
    let R = r, reach = r, misses = 0;
    for (;;) {
      const v = circle(R);
      if (v === 'over') { reach = out ? Math.min(reach, R / LAND_REACH_GROW) : Math.max(reach, R * LAND_REACH_GROW); break; }
      if (v === 'in') { misses = 0; reach = next(R); } else if (++misses >= 2) break;
      if (R === bound) break;
      R = next(R);
    }
    reach = out ? Math.max(r, reach) : Math.min(r, reach);
    if (memo.size > 64) memo.clear();
    memo.set(key, reach);
    return reach;
  }
  let svLandFarCover = true;   // (a test hook's false: the far rings by the box alone, svLandFar; __cmwSteps({ farCover }))
  // The far ring of places with a period whose heights have none, the carry's only one (svLandFar's cover, out to
  // LAND_FAR_COPIES half-periods): its points a side (its fifth entry, GLR.drawLandscape's farN) grow as its log radius
  // does past LAND_FAR_NEAR's, so its rings lie as close as at that reach with GLR.CARRY_FAR_N[0] points, and its cells
  // at the copies' edges, where the glide's exponential stretches them, stay under the plane-edge test; at most
  // LAND_FAR_COVER_N. On the default page's glide at u 0.5 that is reached zoomed in about four and a half times (the
  // box's half-width under 1.57, the ring's reach over 16 of them): past it the rings lie farther apart than at the
  // usual reach, and a copy's cells grow toward wedges again (both directions grow, the grid being N x N)
  const LAND_FAR_COVER_N = 256;
  function svLandCoverRing(ring) {
    const n = GLR.CARRY_FAR_N[0], k = Math.log(ring[3] / ring[2]) / Math.log(LAND_FAR_LAP * LAND_FAR_NEAR);
    ring[4] = Math.min(LAND_FAR_COVER_N, 1 + Math.ceil((n - 1) * Math.max(1, k) - 1e-6));
    return ring;
  }
  const LAND_WALL_BOX = [[0.5, 0.5], [0.2, 0.3], [0.8, 0.7], [0.35, 0.85], [0.7, 0.15], [0.15, 0.8], [0.85, 0.2], [0.5, 0.1], [0.5, 0.9]];
  function svLandFarWalls(carry, ring, copies = false) {
    const w = svLandFarWallsOf(carry, ring);
    if (!w || !copies) return w;
    const d = [...w.d, w.d[0] - 2 * Math.PI], gap = Math.min(...w.d.map((x, k) => x - d[k + 1])), e = Math.max(LAND_WALL_E, Math.min(svLandWallE, LAND_WALL_GAP * gap));
    const m = svLandWallsWide.get(w) || new Map();
    svLandWallsWide.set(w, m);
    if (!m.has(e)) m.set(e, Object.assign({}, w, { e }));
    return m.get(e);
  }
  function svLandFarWallsOf(carry, ring) {
    if (carry.plain || !(S.height === 're' || S.height === 'im')) return null;
    const key = JSON.stringify([chainSig[nSteps()], carry.s, carry.hT == null ? carry.T : carry.hT, S.height, ring]);
    if (svLandWallMemo.has(key)) return svLandWallMemo.get(key);
    if (svLandWallMemo.size > 16) svLandWallMemo.clear();
    const out = svLandWallsOf(cpuMap(carry.hmap), carry.vs ? landBox(carry.vs) : null, ring);
    svLandWallMemo.set(key, out);
    return out;
  }
  function svLandWallsOf(H, src, ring) {
    if (!H || !src) return null;
    const v = (z) => { const w = H(z); return CX.isFin(w) ? landValue(w) : NaN; };
    const sc = LAND_WALL_BOX.map(([fx, fy]) => Math.abs(v(C(src.x0 + fx * (src.x1 - src.x0), src.y0 + fy * (src.y1 - src.y0))))).filter(Number.isFinite).sort((a, b) => a - b);
    const s0 = sc.length ? sc[sc.length >> 1] : NaN;
    if (!(s0 > 0)) return null;
    const m = GLR.CARRY_FAR_N[1] - 1, col = (2 * Math.PI) / m, M = LAND_WALL_FINE * m;
    const walls = LAND_WALL_AT.map((fj) => {
      const r = ring[2] * Math.pow(ring[3] / ring[2], fj), at = (th) => v(C(ring[0] + r * Math.cos(th), ring[1] + r * Math.sin(th)));
      const out = [];
      let th0 = (0.5 * 2 * Math.PI) / M, a = at(th0);
      for (let k = 1; k <= M; k++) {
        const th1 = ((k + 0.5) * 2 * Math.PI) / M, b = at(th1);
        if (Number.isFinite(a) && Number.isFinite(b) && Math.sign(a) !== Math.sign(b)) {
          let tLo = th0, tHi = th1, fl = a;
          for (let it = 0; it < 40; it++) { const mid = (tLo + tHi) / 2, fm = at(mid); if (!Number.isFinite(fm)) break; if (Math.sign(fm) === Math.sign(fl)) { tLo = mid; fl = fm; } else tHi = mid; }
          const t = (tLo + tHi) / 2, p = at(t + col / 2), q = at(t - col / 2);
          if (Math.abs(p) > s0 && Math.abs(q) > s0 && Math.sign(p) !== Math.sign(q)) out.push(((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
        }
        th0 = th1; a = b;
      }
      return out;
    });
    const mid = walls[1], near = (x, y) => { const g = Math.abs(x - y) % (2 * Math.PI); return Math.min(g, 2 * Math.PI - g) < col; };
    const kept = mid.filter((t) => walls.every((L) => L.some((u) => near(u, t))));
    if (!kept.length || kept.length > GLR.WALL_SLOTS) return null;
    // (in the order the ring's decreasing angle meets them, from the largest)
    const d = kept.sort((x, y) => y - x);
    return { d, e: LAND_WALL_E, b: LAND_WALL_B };
  }
  // The carried surface's period: P with the places F(z + P) = F(z) and the heights the same, at LAND_DUP_AT points of the
  // box src (the glide map's period, invHomPer, or at rest the chain's from s, Inverse.keyPeriod, or the least multiple of
  // it, up to LAND_DUP_M, that the height has too); null where none is found. heights false: the places' period alone
  const LAND_DUP_M = 4, LAND_DUP_AT = [[0.5, 0.5], [0.2, 0.3], [0.8, 0.7], [0.35, 0.85], [0.7, 0.15]], LAND_DUP_TOL = 1e-7;
  function svLandPeriod(carry, src, heights = true) {
    if (carry.plain) return null;
    let p0 = null;
    try {
      p0 = carry.b != null ? invHomPer(carry.s, carry.b, carry.u) : carry.a > carry.s ? Inverse.keyPeriod(invPlan(carry.s, carry.a)) : null;
    } catch (e) { p0 = null; }
    if (!p0 || !(CX.abs(p0) > 0)) return null;
    const F = cpuMap(carry.map), H = cpuMap(carry.hmap), same = (a, b) => (CX.isFin(a) ? CX.isFin(b) && CX.abs(CX.sub(a, b)) <= LAND_DUP_TOL * (1 + CX.abs(a)) : !CX.isFin(b));
    const ht = (z) => { const v = H(z); return CX.isFin(v) ? C(landValue(v), 0) : v; };
    const zs = LAND_DUP_AT.map(([fx, fy]) => C(src.x0 + fx * (src.x1 - src.x0), src.y0 + fy * (src.y1 - src.y0)));
    for (let m = 1; m <= LAND_DUP_M; m++) {
      const P = CX.scale(p0, m);
      if (zs.every((z) => same(F(z), F(CX.add(z, P))) && (!heights || same(ht(z), ht(CX.add(z, P)))))) return P;
    }
    return null;
  }
  // An All-at-once span's carry (svBetween's g, g.all) keyed as the Plane keys the span's frame: where its places fold,
  // the point in front is the one the inverse pass fronts at u (invSpanPath's prepared key: its window, radius and
  // points, Inverse.keySing over the span's plan at its steps' times, or svSheetKeySpanAt's through a Newton op), which
  // is plane a's key at u = 0 and plane b's at u = 1, so the frame meets the planes at rest at both ends. The key is a
  // carry's only from plane z (svLandCarry: s 0), so the depth bias reads it at vZ, a point of plane z, the key's own
  // plane. A span with no inverse plan keeps svLandCarry's key, plane b's (svSheetKey), as the Plane's carried meshes key
  // it (mode 3): from u = 0 on, so its departure is ordered as plane b orders it. Any other carry, or one with no key, is
  // returned as it is
  function svLandSpanKeyed(g, carry) {
    if (!g.all || !carry.key) return carry;
    const h = svSpanWhole(svSpanPaths(g), g.b, g.u);
    const p = h && h.path === 'inverse' && h.prep;
    if (p) carry.key = { win: p.win, R: p.R, rs: p.rs, sing: p.sing, per: p.per };
    return carry;
  }
  // ---------------- the carried box's trimmed edges (#3482) ----------------
  // An edge band of the carried box whose image lies within a spot under a pixel (exp's left edge: every column with
  // Re z << 0 lands on w = 0) spends the box's cells where the picture shows nothing. The box keeps its N x N grid and its
  // extent; a trimmed side's first column (row) is a skirt: lattice column 0 stays on the box's edge and column 1 goes k
  // cells of the even lattice in (CARRY_ZIN's uTrim), the columns between spread over the rest, so the skirt's cells still
  // cover the band's image and the cells it spared draw the visible box finer. svLandTrim(carry, src, N, polar, sc) ->
  // [kL, kR, kB, kT], the even lattice's cells each side gives its skirt, or null for none. A side is trimmed by the widest
  // band (of whole columns or rows, at most TRIM_MAX of the lattice) whose image, its places and heights in device px
  // (sc, svLandTrimScale), lies within TRIM_PX of its points' centre, where all three hold:
  // - no patch of the carry (polar, svLandPatches: the map's poles and branch points, the height map's poles) reaches it;
  // - its boundary, read at every lattice place round it, lies within: the map is holomorphic on a band with no pole, so
  //   |F − c| is greatest on the boundary; a cut that crosses the band crosses the boundary, where its jump shows;
  // - an 8 x 8 grid inside it lies within too: a pole the finder missed escapes the boundary, and so may the heights.
  //   Of the height's forms, Re G and Im G are harmonic (bounded by the boundary both ways), ln |G| harmonic away from
  //   G's zeros and poles, |G| subharmonic only (its maximum on the boundary, its least value possibly inside, at a zero).
  // It is stable: the band's key (the glide's ends, s, T, hT, the box, N and the scale) keeps its trim while the band still
  // lies within TRIM_PX, and a trim that no longer does narrows to the widest within TRIM_PX / 2. So an orbit (the scale is
  // the fitted distance's, without the camera's turn or zoom) reads the same bands and keeps the lattice, and a glide's
  // next frame keeps it until a band reaches TRIM_PX
  const TRIM_PX = 0.5, TRIM_IN = 8, TRIM_MAX = 0.45;
  // (the last trim: its key, k and ms; a test's (__cmwLandTrim): off, no trim; px, the bound in place of TRIM_PX)
  const svLandTrimMemo = { key: '', k: null, ms: 0, off: false, px: 0 };
  function svLandTrim(carry, src, N, polar, sc) {
    const F = cpuMap(carry.map), t0 = performance.now();
    if (!F || !sc || N < 16 || svLandTrimMemo.off) return null;
    const key = JSON.stringify([mapKeyOf(svLandEnd(carry.map)), carry.s, carry.T, carry.hT, src.x0, src.x1, src.y0, src.y1, N, +sc.px.toPrecision(4), +sc.pxH.toPrecision(4), svLandTrimMemo.px]);
    const M = N - 1, dx = (src.x1 - src.x0) / M, dy = (src.y1 - src.y0) / M, K = Math.floor(TRIM_MAX * M);
    // (the image of lattice place (i, j) in device px: its place and its height; null where either is not finite, or where
    // a value on the way passes the float32 bound, as svLandReach reads it (svLandInner): the GPU's places are not the CPU's
    // there)
    const inner = svLandInner(svLandEnd(carry.map), carry.map);
    const at = (i, j) => {
      const z = C(src.x0 + i * dx, src.y0 + j * dy), w = F(z), h = sc.hgt(z);
      return CX.isFin(w) && Number.isFinite(h) && CX.abs(w) <= F32_STAGE_MAX && !inner.some((I) => I(z) > F32_STAGE_MAX) ? [w.re * sc.px, w.im * sc.px, h * sc.pxH] : null;
    };
    // (side s's band of k columns, or rows: 0 left, 1 right, 2 bottom, 3 top)
    const band = (s, k) => (s < 2 ? { i0: s === 0 ? 0 : M - k, i1: s === 0 ? k : M, j0: 0, j1: M } : { i0: 0, i1: M, j0: s === 2 ? 0 : M - k, j1: s === 2 ? k : M });
    const fits = (s, k, r) => {
      const b = band(s, k), x0 = src.x0 + b.i0 * dx, x1 = src.x0 + b.i1 * dx, y0 = src.y0 + b.j0 * dy, y1 = src.y0 + b.j1 * dy;
      if ((polar || []).some((p) => p[0] + p[3] >= x0 && p[0] - p[3] <= x1 && p[1] + p[3] >= y0 && p[1] - p[3] <= y1)) return false;
      const pts = [];
      for (let i = b.i0; i <= b.i1; i++) pts.push(at(i, b.j0), at(i, b.j1));
      for (let j = b.j0 + 1; j < b.j1; j++) pts.push(at(b.i0, j), at(b.i1, j));
      for (let a = 0; a < TRIM_IN; a++) for (let c = 0; c < TRIM_IN; c++) pts.push(at(b.i0 + (a + 0.5) / TRIM_IN * (b.i1 - b.i0), b.j0 + (c + 0.5) / TRIM_IN * (b.j1 - b.j0)));
      if (pts.some((p) => !p)) return false;
      const m = [0, 1, 2].map((q) => pts.reduce((t, p) => t + p[q], 0) / pts.length);
      return pts.every((p) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]) <= r);
    };
    // (the widest band of side s within r: a band holds the narrower ones, so by bisection)
    const widest = (s, r) => {
      if (!fits(s, 1, r)) return 0;
      let lo = 1, hi = K;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (fits(s, mid, r)) lo = mid; else hi = mid - 1; }
      return lo;
    };
    const was = svLandTrimMemo.key === key ? svLandTrimMemo.k : null;
    const R = svLandTrimMemo.px || TRIM_PX;
    const k = [0, 1, 2, 3].map((s) => (!was ? widest(s, R) : was[s] > 0 && !fits(s, was[s], R) ? widest(s, R / 2) : was[s]));
    // (opposite sides leave at least a quarter of the lattice between their skirts: the narrower one goes)
    for (const [p, q] of [[0, 1], [2, 3]]) if (k[p] + k[q] > M - (M >> 2)) k[k[p] < k[q] ? p : q] = 0;
    Object.assign(svLandTrimMemo, { key, k, ms: performance.now() - t0 });
    return k.some((v) => v > 0) ? k : null;
  }
  // svLandTrim's scale for a Landscape frame of box (geo, GLR.landGeom's) on pane, with the frame's height rules st
  // ({scale, heightMode, mu, heightComp}): px, the device px a place unit spans, and pxH, a unit of height, both at the
  // camera's fitted distance (landFitDist: the camera's turn and zoom are not in it); hgt(z), the height the frame draws
  // over the point z of plane s (the carry's height map through GLR.landHeightAt), NaN where it has none
  function svLandTrimScale(carry, box, geo, pane, st) {
    const hF = cpuMap(carry.hmap), hOf = GLR.landHeightAt(Object.assign({ box }, st));
    if (!hF || !hOf) return null;
    const pxH = (pane.h * (pane.dpr || 1)) / (2 * Math.tan(CAM3.fov / 2) * landFitDist(geo, pane));
    const hgt = (z) => { const v = hF(z); return CX.isFin(v) ? hOf(landValue(v)) : NaN; };
    return { px: (2 / geo.Mx) * pxH, pxH, hgt };
  }
