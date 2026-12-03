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
  // ---------------- the carried Landscape's grid on the move ----------------
  // A glide's frame on the move (its tween, a play, the thread's coast, or a scrub or swipe within 150 ms of its last
  // move) draws the carried box's grid at a stride of LAND_MOVE_STRIDE of its points (GLR.drawLandscape's stride,
  // LAND_CARRY_VS's uStride), over one more point a side than at rest, so its cells come out even: 257 points, 128 cells
  // of two a side. The surface's draw is bound by its vertices, six a cell (two triangles of three corners, each corner
  // testing its own triangle), and the box's 256 points a side cost most of a moving frame on a CPU renderer: the
  // stride draws a quarter of them. Its heights and normals are made at every point, and a triangle is kept when the
  // grid's four triangles it covers are (keptCoarse), so it tears where the grid does and is shaded from the same
  // normals; its colour is the fragment's own, as at every stride. The pole and branch point patches and the far rings
  // draw every point: their cells stretch over the far plane, where a coarser one shows. So does a seam's band, and a
  // frame at rest, an orbit or zoom of it, a figure's and an export's (render3D). svLandMove (a test hook's): stride, 1
  // to draw every point on the move too, up to 16 a coarser grid (a test's control); force, every carried frame of the steps
  // view drawn as on the move (a parked one too)
  const LAND_MOVE_STRIDE = 2, svLandMove = { stride: LAND_MOVE_STRIDE, force: false };
  // whether the steps view's carried Landscape frame is drawn as on the move
  const svLandOnMove = () => svLandMove.stride > 1 && !!(svLandMove.force || SV.anim || SV.play || SV.g.moving() || (SV.drag && SV.drag.moved && interacting()));
