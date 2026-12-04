// The CPU reference of a plane glide frame over its sheets (issue #1108): for each pixel w asked for, the colour the frame
// shows there, worked out in float64 from the chain's CPU twins alone, so a suite can grade the GPU's frames (the exact
// pass's and the carried meshes') pixel by pixel, the band about a cut's image included.
// An expression for eval, as held_frames.js is: `const { SCRIPT } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'sheet_ref.js'), 'utf8'))`.
// SCRIPT is a page script that defines window.__sheetRef(o):
// - o.frame: the tag of the glide frame's kept pixels (held_frames.js's grab), whose record (__heldAt[tag].g, an exact
//   frame's: its camera, its sheet key and its count of sheets) places w and orders the points over it;
// - o.base: the tag of plane b's parked frame, a coloured plane drawn in its own colour, kept with its camera;
// - o.px: the device pixels [[x, y]] of o.frame to work out;
// - o.spec: the glide's map spec, { mode: 1, base, hi, t } (svGlideMap's), whose CPU twin is __cmwEval('cpuMap');
// - o.sheets: how many of the frame's sheets to solve on (the record's count by default: the chain as it is and its
//   copies, svGlideSheets); o.only: the one sheet solved on (the others give no point), so a suite reads each sheet's front
//   point and colour apart; o.seeds: [columns, rows] of Newton's seeds (default [12, 8]) over SPAN times the frame's window;
// - o.sing: the branch points of plane s ([[x, y]]): about each, seeds on a log-polar grid (radii from SPAN times the
//   window's half-size down to SING_MIN_PX device px, halving, at SING_ANGLES angles off the axes), so a root next to one
//   has a seed within a factor of 2 in modulus and π / SING_ANGLES in argument, inside Newton's basin for a root or a log;
//   Newton's step is held to half the distance to the nearest of them, so an iterate there does not jump past it, and the
//   derivative's difference is relative to that distance;
// - o.cut: the source cut's angle in degrees, a ray from 0 (null: none known), where a pixel's colour may be a blend of
//   both lips' (below);
// - o.phase: a fraction of the frame's smaller half-side, for a plane b drawn in the Phase style, whose colour is arg w's
//   alone: each value is read at that radius from plane b's 0, at its own argument, so a value past the canvas or next
//   to 0, where the wheel turns within a few pixels, is read as well as any other (a value at 0 itself is a line);
// - o.flip (a control's, with o.cut): a front point within FLIP_ARG of the cut in argument is coloured as its mirror
//   image across the ray, the point on the cut's other lip.
// - o.memo: a Map a suite keeps for runs over the same map and chain, whose solves are the same where their points, seeds,
//   branch points and sheet are (the roots found on a sheet are kept by those and not worked out again); no memo, no keeping.
// At each pixel w: the points z with H_u(z) = w on each sheet (H_u that sheet's CPU twin, __cmwEval's spec.sheet), by
// Newton's method from every seed (a step held to 2 + |z| / 2, and to o.sing's half distance), all pixels and seeds in
// step, one twin call per step. The front point is the first sheet's with any (the exact pass draws the chain as it is
// and then its copies, nearest first, and the first drawn wins), and among that sheet's points the front one by
// Inverse.order on the frame's sheet key, as the inverse pass orders them (at opacity 1: its alpha is not composited).
// Where the chain as it is is in front this is the exact frame's picture. Where a copy is, the frames choose among copies
// whose keys tie by a draw order of their own (steps_glide_copy_front_cmd.js grades them sheet by sheet, o.only), so
// out.sheet says which sheet this rule took.
// Its colour is plane b's own colour at its value there, G_{base→hi}(z) on its sheet (the copies take plane b's colour,
// as the exact pass colours them): o.base's pixels, bilinear at that value. A pixel whose front point lies within the
// pixel's own footprint of o.cut (COVER_PX px mapped back by |H_u'| there) straddles the cut's image, and the exact pass
// blends the two lips by their cover of it: its colour is the mean of COVER_N x COVER_N samples across the pixel, each
// solved from the centre's points and their mirror images across the cut, and coloured as a centre is.
// Answers { n, sheets, none (no point on any sheet), off (the value off o.base's canvas), line (the value by a colour line
// of o.base: __giRange over 12, test/lib/pixel_diff.js), alike (the front point another sheet's too: sheets placed
// alike there, such as the logarithm's sheets k and k + 2 half way, which the frame tells apart by its draw order alone,
// so its colour is either's), cover (the pixels coloured by their samples), front: { sheet: count } (the centres'),
// flipped (o.flip's: the front points moved to the other lip), col: per pixel [r, g, b] or null (a covered pixel's when
// all its samples have one: else counted by the first sample's reason), sheet: per pixel the front point's sheet (a
// covered pixel's when all its samples share one, else -1) or null, sides: per pixel the colours of its samples (each one
// side's of the cut where the pixel straddles it; a centre's own colour else) or null, on: per pixel the sheets its
// samples' front points are on, or null, z: per pixel the centre's front point [x, y], or null }.
// The page needs pixel_diff.js's SCRIPT (window.__giRange) defined first.
(() => {
  const SPAN = 1.5, FLIP_ARG = 0.05, SING_MIN_PX = 1e-3, SING_ANGLES = 8, COVER_PX = 0.75, COVER_N = 8;
  // (a root is kept when |H_u(z) - w| is within RES of 1 + |w|; two roots on a sheet within SAME of 1 + |z| are one)
  const RES = 1e-9, SAME = 1e-6, ITERS = 40;
  const SCRIPT = `window.__sheetRef = (o) => {
  const K = window.__heldPx, A = window.__heldAt, g = A[o.frame].g, v = g.view, pv = A[o.base].v, P = K[o.base];
  const cv = document.getElementById('canvasL'), W = cv.width, H = cv.height, dpr = W / g.w, px1 = 1 / (v.s * dpr);
  const n = o.sheets || g.sheets || 1, [SX, SY] = o.seeds || [12, 8];
  const spec = (s) => Object.assign({}, o.spec, s ? { sheet: s } : {});
  const wOf = (x, y) => [v.cx + (x / dpr - g.w / 2) / v.s, v.cy - (y / dpr - g.h / 2) / v.s];
  const ws = o.px.map(([x, y]) => wOf(x + 0.5, y + 0.5));
  const hw = ${SPAN} * g.w / 2 / v.s, hh = ${SPAN} * g.h / 2 / v.s, seeds = [];
  for (let i = 0; i < SX; i++) for (let j = 0; j < SY; j++) seeds.push([v.cx - hw + (i + 0.5) * 2 * hw / SX, v.cy - hh + (j + 0.5) * 2 * hh / SY]);
  const sing = o.sing || [];
  for (const b of sing) for (let r = Math.max(hw, hh); r >= ${SING_MIN_PX} * px1; r /= 2) for (let k = 0; k < ${SING_ANGLES}; k++) { const a = (k + 0.5) * 2 * Math.PI / ${SING_ANGLES}; seeds.push([b[0] + r * Math.cos(a), b[1] + r * Math.sin(a)]); }
  // (the distance from z to the nearest branch point, Infinity with none; the difference step there)
  const toB = (z) => sing.reduce((m, b) => Math.min(m, Math.hypot(z[0] - b[0], z[1] - b[1])), Infinity);
  const stepOf = (z, b) => 1e-7 * Math.max(Math.min(1 + Math.hypot(z[0], z[1]), b), 1e-12);
  // (the roots over each of the points W on every sheet, Newton's method from seedsOf(p)'s seeds, all in step, one twin
  // call a step: R[p] = [{ s, z }])
  const solve = (Wp, seedsOf) => {
    const R = Wp.map(() => []);
    for (let s = 0; s < n; s++) {
      if (o.only != null && s !== o.only) continue;
      const Z = [];
      Wp.forEach((w, p) => seedsOf(p).forEach((z) => Z.push({ p, z: z.slice(), live: true })));
      // (o.memo: a Map a suite keeps for runs over the same map, whose solves are the same where their points, seeds, branch points and
      // sheet are: the roots found on this sheet are kept by those, and a later run over the same takes them, not worked out again;
      // the chain is not in the key, so a memo is good only while the chain is unchanged: a suite keeps one per reference() call)
      const key = o.memo ? JSON.stringify([spec(s), o.sing || null, Wp, Z.map((q) => q.z)]) : null;
      if (key && o.memo.has(key)) { for (const [p, e] of o.memo.get(key)) R[p].push({ s: e.s, z: e.z.slice() }); continue; }
      const found = [];
      for (let it = 0; it < ${ITERS}; it++) {
        const L = Z.filter((q) => q.live);
        if (!L.length) break;
        const pts = [];
        for (const q of L) { q.b = toB(q.z); q.h = stepOf(q.z, q.b); pts.push(q.z, [q.z[0] + q.h, q.z[1]]); }
        const F = __cmwEval('cpuMap', spec(s), pts) || [];
        L.forEach((q, i) => {
          const f = F[2 * i], f2 = F[2 * i + 1], w = Wp[q.p];
          const d = f && f2 ? [(f2[0] - f[0]) / q.h, (f2[1] - f[1]) / q.h] : [0, 0], dd = d[0] * d[0] + d[1] * d[1];
          if (!(dd > 0) || !isFinite(dd)) { q.live = false; q.z = null; return; }
          const r = [f[0] - w[0], f[1] - w[1]];
          let st = [(r[0] * d[0] + r[1] * d[1]) / dd, (r[1] * d[0] - r[0] * d[1]) / dd];
          const sl = Math.hypot(st[0], st[1]), mx = Math.min(2 + 0.5 * Math.hypot(q.z[0], q.z[1]), 0.5 * q.b);
          if (sl > mx) st = [st[0] * mx / sl, st[1] * mx / sl];
          q.z = [q.z[0] - st[0], q.z[1] - st[1]];
          if (!isFinite(q.z[0]) || !isFinite(q.z[1])) { q.live = false; q.z = null; } else if (sl < 1e-12 * (1 + Math.hypot(q.z[0], q.z[1]))) q.live = false;
        });
      }
      const Q = Z.filter((q) => q.z), F = __cmwEval('cpuMap', spec(s), Q.map((q) => q.z)) || [];
      Q.forEach((q, i) => {
        const f = F[i], w = Wp[q.p], Rp = R[q.p];
        if (!f || !(Math.hypot(f[0] - w[0], f[1] - w[1]) <= ${RES} * (1 + Math.hypot(w[0], w[1])))) return;
        if (Rp.some((e) => e.s === s && Math.hypot(e.z[0] - q.z[0], e.z[1] - q.z[1]) <= ${SAME} * (1 + Math.hypot(q.z[0], q.z[1])))) return;
        Rp.push({ s, z: q.z }); found.push([q.p, { s, z: q.z.slice() }]);
      });
      if (key) o.memo.set(key, found);
    }
    return R;
  };
  const out = { n: ws.length, sheets: n, none: 0, off: 0, line: 0, alike: 0, cover: 0, front: {}, flipped: 0, col: ws.map(() => null), sides: ws.map(() => null), sheet: ws.map(() => null), on: ws.map(() => null) };
  // (the cut's ray th: the argument of z from it, the distance from it, and the mirror image across it, e^(2 i th) conj(z))
  const th = o.cut != null ? o.cut * Math.PI / 180 : null;
  const fromCut = (z) => { const d = Math.atan2(z[1], z[0]) - th; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
  const offCut = (z) => Math.hypot(z[0], z[1]) * Math.sin(Math.min(fromCut(z), Math.PI / 2));
  const mirror = (z) => { const c = Math.cos(2 * th), s = Math.sin(2 * th); return [c * z[0] + s * z[1], s * z[0] - c * z[1]]; };
  // (the front point: the first sheet's, then Inverse.order on the sheet key among that sheet's points; 'none', or
  // 'alike' (another sheet with the same point: two sheets placed alike there, which the frame tells apart by its draw
  // order alone); o.flip moves a front point within FLIP_ARG of the cut to its mirror image)
  const frontOf = (R) => {
    if (!R.length) return 'none';
    const s0 = Math.min(...R.map((e) => e.s));
    const lay = Inverse.order(R.filter((e) => e.s === s0).map((e) => { const z = { re: e.z[0], im: e.z[1] }, k = g.key ? g.key(z) : 0; return { z, k, D: k, lam: null, s: e.s }; }));
    const s = lay[0].s, z = [lay[0].z.re, lay[0].z.im];
    if (R.some((e) => e.s !== s && Math.hypot(e.z[0] - z[0], e.z[1] - z[1]) <= ${SAME} * (1 + Math.hypot(z[0], z[1])))) return 'alike';
    return { s, z };
  };
  const flipped = (f) => (o.flip && th != null && fromCut(f.z) <= ${FLIP_ARG} ? (out.flipped++, { s: f.s, z: mirror(f.z) }) : f);
  // (the colours of front points F ({ s, z }): each one's value on plane b on its sheet, read in o.base's pixels; 'off' or
  // 'line' where it cannot be. o.phase: read at that radius from plane b's 0, at the value's argument)
  const at = (x, y, c) => P[4 * (y * W + x) + c], RR = o.phase ? o.phase * Math.min(g.w, g.h) / 2 / pv.s : 0;
  const colours = (F) => {
    const C = F.map(() => 'off');
    for (let s = 0; s < n; s++) {
      const I = [];
      F.forEach((f, p) => { if (f.s === s) I.push(p); });
      if (!I.length) continue;
      const V = __cmwEval('cpuMap', Object.assign({ mode: 0, a: o.spec.base || 0, b: o.spec.hi }, s ? { sheet: s } : {}), I.map((p) => F[p].z)) || [];
      I.forEach((p, i) => {
        let val = V[i];
        if (!val) return;
        if (RR) { const m = Math.hypot(val[0], val[1]); if (!(m > 0)) { C[p] = 'line'; return; } val = [RR * val[0] / m, RR * val[1] / m]; }
        const fx = ((val[0] - pv.cx) * pv.s + g.w / 2) * dpr - 0.5, fy = (g.h / 2 - (val[1] - pv.cy) * pv.s) * dpr - 0.5;
        const qx = Math.floor(fx), qy = Math.floor(fy), ax = fx - qx, ay = fy - qy;
        if (qx < 2 || qy < 2 || qx >= W - 3 || qy >= H - 3) return;
        if (__giRange(P, W, qx, qy) > 12) { C[p] = 'line'; return; }
        C[p] = [0, 1, 2].map((c) => (1 - ay) * ((1 - ax) * at(qx, qy, c) + ax * at(qx + 1, qy, c)) + ay * ((1 - ax) * at(qx, qy + 1, c) + ax * at(qx + 1, qy + 1, c)));
      });
    }
    return C;
  };
  const roots = solve(ws, () => seeds), fronts = roots.map(frontOf);
  // (a pixel whose front point lies within its own footprint of the cut, COVER_PX px across mapped back by |H_u'| there, is
  // one the frame covers on both lips, a blend by their cover: its colour is the mean of COVER_N x COVER_N samples across
  // the pixel, each solved from the centre's points and their mirror images and coloured as a centre is)
  const centre = [], cover = [];
  fronts.forEach((f, p) => { if (typeof f === 'string') out[f]++; else { out.front[f.s] = (out.front[f.s] || 0) + 1; out.sheet[p] = f.s; centre.push(p); } });
  out.z = fronts.map((f) => (typeof f === 'string' ? null : f.z));
  if (th != null && centre.length) {
    const J = centre.map(() => 0);
    for (let s = 0; s < n; s++) {
      const I = centre.filter((p) => fronts[p].s === s);
      if (!I.length) continue;
      const pts = [];
      for (const p of I) { const z = fronts[p].z, h = stepOf(z, toB(z)); pts.push(z, [z[0] + h, z[1]]); }
      const F = __cmwEval('cpuMap', spec(s), pts) || [];
      I.forEach((p, i) => { const z = fronts[p].z, h = stepOf(z, toB(z)), a = F[2 * i], b = F[2 * i + 1]; J[centre.indexOf(p)] = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) / h : 0; });
    }
    centre.forEach((p, k) => { if (!(J[k] > 0) || offCut(fronts[p].z) <= ${COVER_PX} * px1 / J[k]) cover.push(p); });
  }
  const sub = [], owner = [];
  for (const p of cover) {
    const [x, y] = o.px[p];
    for (let i = 0; i < ${COVER_N}; i++) for (let j = 0; j < ${COVER_N}; j++) { sub.push(wOf(x + (i + 0.5) / ${COVER_N}, y + (j + 0.5) / ${COVER_N})); owner.push(p); }
  }
  const subFronts = sub.length ? solve(sub, (k) => roots[owner[k]].flatMap((e) => [e.z, mirror(e.z)])).map(frontOf) : [];
  const covered = new Set(cover);
  out.cover = cover.length;
  // (the centres' colours, then each covered pixel's mean, when all of its samples have one)
  const flat = centre.filter((p) => !covered.has(p)), cc = colours(flat.map((p) => flipped(fronts[p])));
  flat.forEach((p, i) => { if (typeof cc[i] === 'string') out[cc[i]]++; else { out.col[p] = cc[i]; out.sides[p] = [cc[i]]; out.on[p] = [fronts[p].s]; } });
  const okSub = subFronts.map((f) => typeof f !== 'string'), sc = colours(subFronts.map((f) => (typeof f === 'string' ? { s: -1, z: [0, 0] } : flipped(f))));
  for (const p of cover) {
    const ks = owner.map((q, k) => (q === p ? k : -1)).filter((k) => k >= 0);
    const bad = ks.find((k) => !okSub[k] || typeof sc[k] === 'string');
    if (bad !== undefined) { out[!okSub[bad] ? subFronts[bad] : sc[bad]]++; continue; }
    out.sheet[p] = ks.every((k) => subFronts[k].s === subFronts[ks[0]].s) ? subFronts[ks[0]].s : -1;
    out.col[p] = [0, 1, 2].map((c) => ks.reduce((t, k) => t + sc[k][c], 0) / ks.length);
    out.sides[p] = ks.map((k) => sc[k]);
    out.on[p] = [...new Set(ks.map((k) => subFronts[k].s))].sort();
  }
  return out;
};`;
  return { SCRIPT, SPAN };
})()
