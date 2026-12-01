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
//   copies, svGlideSheets); o.seeds: [columns, rows] of Newton's seeds (default [12, 8]) over SPAN times the frame's window;
// - o.flip (a control's): the source cut's angle in degrees (a ray from 0); a front point within FLIP_ARG of it in
//   argument is coloured as its mirror image across the ray, the point on the cut's other lip.
// At each pixel w: the points z with H_u(z) = w on each sheet (H_u that sheet's CPU twin, __cmwEval's spec.sheet), by
// Newton's method from every seed, all pixels and seeds in step, one twin call per step; the front point is the first
// sheet's with any (the exact pass draws the chain as it is and then its copies, nearest first, and the first drawn wins),
// and among that sheet's points the front one by Inverse.order on the frame's sheet key, as the inverse pass orders them
// (at opacity 1: its alpha is not composited). Its colour is plane b's own colour at its value there, G_{base→hi}(z) on
// its sheet (the copies take plane b's colour, as the exact pass colours them): o.base's pixels, bilinear at that value.
// Answers { n, sheets, none (no point on any sheet), off (the value off o.base's canvas), line (the value by a colour line
// of o.base: __giRange over 12, test/lib/pixel_diff.js), front: { sheet: count }, flipped (o.flip's: the front points
// moved to the other lip), col: per pixel [r, g, b] or null }.
// The page needs pixel_diff.js's SCRIPT (window.__giRange) defined first.
(() => {
  const SPAN = 1.5, FLIP_ARG = 0.05;
  // (a root is kept when |H_u(z) - w| is within RES of 1 + |w|; two roots on a sheet within SAME of 1 + |z| are one)
  const RES = 1e-9, SAME = 1e-6, ITERS = 40;
  const SCRIPT = `window.__sheetRef = (o) => {
  const K = window.__heldPx, A = window.__heldAt, g = A[o.frame].g, v = g.view, pv = A[o.base].v, P = K[o.base];
  const cv = document.getElementById('canvasL'), W = cv.width, H = cv.height, dpr = W / g.w;
  const n = o.sheets || g.sheets || 1, [SX, SY] = o.seeds || [12, 8];
  const spec = (s) => Object.assign({}, o.spec, s ? { sheet: s } : {});
  const ws = o.px.map(([x, y]) => [v.cx + ((x + 0.5) / dpr - g.w / 2) / v.s, v.cy - ((y + 0.5) / dpr - g.h / 2) / v.s]);
  const hw = ${SPAN} * g.w / 2 / v.s, hh = ${SPAN} * g.h / 2 / v.s, seeds = [];
  for (let i = 0; i < SX; i++) for (let j = 0; j < SY; j++) seeds.push([v.cx - hw + (i + 0.5) * 2 * hw / SX, v.cy - hh + (j + 0.5) * 2 * hh / SY]);
  const roots = ws.map(() => []);
  for (let s = 0; s < n; s++) {
    // (Newton's method on H_u(z) = w, the derivative a forward difference; a step is held to 2 + |z| / 2)
    const Z = [];
    ws.forEach((w, p) => seeds.forEach((z) => Z.push({ p, z: z.slice(), live: true })));
    for (let it = 0; it < ${ITERS}; it++) {
      const L = Z.filter((q) => q.live);
      if (!L.length) break;
      const pts = [];
      for (const q of L) { q.h = 1e-7 * (1 + Math.hypot(q.z[0], q.z[1])); pts.push(q.z, [q.z[0] + q.h, q.z[1]]); }
      const F = __cmwEval('cpuMap', spec(s), pts) || [];
      L.forEach((q, i) => {
        const f = F[2 * i], f2 = F[2 * i + 1], w = ws[q.p];
        const d = f && f2 ? [(f2[0] - f[0]) / q.h, (f2[1] - f[1]) / q.h] : [0, 0], dd = d[0] * d[0] + d[1] * d[1];
        if (!(dd > 0) || !isFinite(dd)) { q.live = false; q.z = null; return; }
        const r = [f[0] - w[0], f[1] - w[1]];
        let st = [(r[0] * d[0] + r[1] * d[1]) / dd, (r[1] * d[0] - r[0] * d[1]) / dd];
        const sl = Math.hypot(st[0], st[1]), mx = 2 + 0.5 * Math.hypot(q.z[0], q.z[1]);
        if (sl > mx) st = [st[0] * mx / sl, st[1] * mx / sl];
        q.z = [q.z[0] - st[0], q.z[1] - st[1]];
        if (!isFinite(q.z[0]) || !isFinite(q.z[1])) { q.live = false; q.z = null; } else if (sl < 1e-12 * (1 + Math.hypot(q.z[0], q.z[1]))) q.live = false;
      });
    }
    const Q = Z.filter((q) => q.z), F = __cmwEval('cpuMap', spec(s), Q.map((q) => q.z)) || [];
    Q.forEach((q, i) => {
      const f = F[i], w = ws[q.p], R = roots[q.p];
      if (!f || !(Math.hypot(f[0] - w[0], f[1] - w[1]) <= ${RES} * (1 + Math.hypot(w[0], w[1])))) return;
      if (R.some((e) => e.s === s && Math.hypot(e.z[0] - q.z[0], e.z[1] - q.z[1]) <= ${SAME} * (1 + Math.hypot(q.z[0], q.z[1])))) return;
      R.push({ s, z: q.z });
    });
  }
  const out = { n: ws.length, sheets: n, none: 0, off: 0, line: 0, front: {}, flipped: 0, col: ws.map(() => null) };
  // (o.flip: a point near the cut's ray, z = r e^(i phi), moved to e^(2 i th) conj(z), its mirror image across the ray th)
  const th = o.flip != null ? o.flip * Math.PI / 180 : null;
  const lip = (z) => {
    if (th == null) return z;
    const d = Math.atan2(z[1], z[0]) - th, a = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(a) > ${FLIP_ARG}) return z;
    out.flipped++;
    const c = Math.cos(2 * th), s = Math.sin(2 * th);
    return [c * z[0] + s * z[1], s * z[0] - c * z[1]];
  };
  // (the front point: the first sheet's, then Inverse.order on the sheet key)
  const front = roots.map((R) => {
    if (!R.length) { out.none++; return null; }
    const s = Math.min(...R.map((e) => e.s));
    const lay = Inverse.order(R.filter((e) => e.s === s).map((e) => { const z = { re: e.z[0], im: e.z[1] }, k = g.key ? g.key(z) : 0; return { z, k, D: k, lam: null }; }));
    out.front[s] = (out.front[s] || 0) + 1;
    return { s, z: lip([lay[0].z.re, lay[0].z.im]) };
  });
  // (each front point's value on plane b, on its sheet, and plane b's colour there)
  const at = (x, y, c) => P[4 * (y * W + x) + c];
  for (let s = 0; s < n; s++) {
    const I = [];
    front.forEach((f, p) => { if (f && f.s === s) I.push(p); });
    if (!I.length) continue;
    const V = __cmwEval('cpuMap', Object.assign({ mode: 0, a: o.spec.base || 0, b: o.spec.hi }, s ? { sheet: s } : {}), I.map((p) => front[p].z)) || [];
    I.forEach((p, i) => {
      const val = V[i];
      const fx = val ? ((val[0] - pv.cx) * pv.s + g.w / 2) * dpr - 0.5 : -1, fy = val ? (g.h / 2 - (val[1] - pv.cy) * pv.s) * dpr - 0.5 : -1;
      const qx = Math.floor(fx), qy = Math.floor(fy), ax = fx - qx, ay = fy - qy;
      if (qx < 2 || qy < 2 || qx >= W - 3 || qy >= H - 3) { out.off++; return; }
      if (__giRange(P, W, qx, qy) > 12) { out.line++; return; }
      out.col[p] = [0, 1, 2].map((c) => (1 - ay) * ((1 - ax) * at(qx, qy, c) + ax * at(qx + 1, qy, c)) + ay * ((1 - ax) * at(qx, qy + 1, c) + ax * at(qx + 1, qy + 1, c)));
    });
  }
  return out;
};`;
  return { SCRIPT, SPAN };
})()
