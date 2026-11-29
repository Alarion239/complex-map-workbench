  // ---------------- the carried surface's outer far ring (a part of the Landscape's draw, 06-draws-3d.js): its copies' strip and walls, whose uniforms carryHeights and the patches' draw set ----------------
  // the gap column of an outer far ring of n x n vertices with its copies' strip (polar.dup, svLandFarDup): the cells
  // between it and the next span the strip (CARRY_ZIN's uGap, svDupTheta)
  const dupGap = (n) => Math.floor((n - 1) / 2);
  // uGap for a patch polar of N points a side: its gap column, or -1 with no copies' strip
  const gapOf = (polar, N) => (polar && polar.dup ? dupGap(N) : -1);
  // The columns of an outer far ring with walls (polar.walls, svLandFarWalls: {d: the walls' angles in the order the ring's
  // decreasing angle meets them, d[0] in [0, 2 pi), e: the half-width of a wall's cell, b: the grading}) on an n x n grid
  // (CARRY_ZIN): each wall k from column s[k] has one cell on it, from d[k] + e to d[k] - e (the wall's face, or across a
  // cut of the map, torn and left out), then K[k] cells over the arc to the next wall less e, L[k] long, at the angles
  // d[k] - e - L[k] g(t), g(t) = (1 - b) t + b (1 - cos(pi t)) / 2, t from 0 to 1: b times finer next to the walls than
  // uniform. Each arc has columns in proportion to its length, at least WALL_MIN_K; the last column is column 0's angle
  // less 2 pi, so the ring is closed. -> {s, d, L, K} of up to WALL_SLOTS walls, or null where the grid has too few columns
  const WALL_MIN_K = 4;
  function wallLayout(w, n) {
    const m = n - 1, N = w.d.length, d = [...w.d, w.d[0] - 2 * Math.PI], L = w.d.map((x, k) => d[k] - d[k + 1] - 2 * w.e);
    const room = m - N, tot = L.reduce((a, x) => a + x, 0);
    if (N > WALL_SLOTS || room < WALL_MIN_K * N || L.some((x) => !(x > 0))) return null;
    const K = L.map((x) => Math.max(WALL_MIN_K, Math.round((room * x) / tot)));
    K[N - 1] = room - K.slice(0, N - 1).reduce((a, x) => a + x, 0);
    if (K[N - 1] < WALL_MIN_K) return null;
    const S = K.map((x, k) => k + K.slice(0, k).reduce((a, y) => a + y, 0));
    return { s: S, d: w.d, L, K };
  }
  // wallLayout(w, n), kept on w per n (svPatchZ asks it for each of a ring's n x n points)
  const wallLayouts = new WeakMap();
  function wallLayoutOf(w, n) {
    let m = wallLayouts.get(w);
    if (!m) wallLayouts.set(w, (m = new Map()));
    if (!m.has(n)) m.set(n, wallLayout(w, n));
    return m.get(n);
  }
  // the column angle of an n x n ring with walls w at grid column i (as CARRY_ZIN places it), or null without a layout
  function wallTheta(w, i, n) {
    const o = wallLayoutOf(w, n);
    if (!o) return null;
    let k = 0;
    for (let q = 1; q < o.s.length; q++) if (i >= o.s[q]) k = q;
    if (i < o.s[k] + 1) return o.d[k] + w.e - 2 * w.e * (i - o.s[k]);
    const t = (i - o.s[k] - 1) / o.K[k];
    return o.d[k] - w.e - o.L[k] * ((1 - w.b) * t + w.b * 0.5 * (1 - Math.cos(Math.PI * t)));
  }
  // the wall layout's uniforms (CARRY_ZIN) for polar's grid of n x n: none (uWallN 0) for a grid without walls, a seamed
  // patch's or the box's. Only the single surface's carry places by them (carryHeights, its draw); All sheets' grids do not
  function wallUniforms(P, polar, n) {
    const w = polar && !polar.seam && polar.walls ? polar.walls : null, o = w ? wallLayoutOf(w, n) : null;
    u1i(P, 'uWallN', o ? o.s.length : 0);
    if (!o) return;
    const v4 = (a) => Array.from({ length: WALL_SLOTS }, (_, k) => (k < a.length ? a[k] : 0));
    u4f(P, 'uWallS', ...v4(o.s)); u4f(P, 'uWallD', ...v4(o.d)); u4f(P, 'uWallL', ...v4(o.L)); u4f(P, 'uWallK', ...v4(o.K));
    u1f(P, 'uWallB', w.b); u1f(P, 'uWallE', w.e);
  }
